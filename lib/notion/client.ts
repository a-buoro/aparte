import {
  Client,
  isFullBlock,
  isFullPage,
  type BlockObjectRequest,
} from "@notionhq/client";

import type { NotionBlock } from "@/lib/notion/schema";

const NOTION_VERSION = "2026-03-11";

type NotionClientLike = Pick<Client, "search" | "pages" | "blocks">;

type RetryOptions = {
  maxRetries?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  random?: () => number;
};

function responseHeader(headers: unknown, name: string) {
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  if (typeof headers === "object" && headers !== null) {
    const entry = Object.entries(headers as Record<string, unknown>).find(
      ([key]) => key.toLowerCase() === name.toLowerCase(),
    );
    return typeof entry?.[1] === "string" ? entry[1] : undefined;
  }
  return undefined;
}

export function notionErrorStatus(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }
  return undefined;
}

export async function withNotionRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
) {
  const maxRetries = options.maxRetries ?? 4;
  const sleep =
    options.sleep ??
    ((milliseconds: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));
  const random = options.random ?? Math.random;

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const status = notionErrorStatus(error);
      if ((status !== 429 && status !== 529) || attempt >= maxRetries) {
        throw error;
      }

      const headers =
        typeof error === "object" && error !== null && "headers" in error
          ? error.headers
          : undefined;
      const retryAfter = Number(responseHeader(headers, "retry-after"));
      const backoff = 350 * 2 ** attempt;
      const minimumDelay = Number.isFinite(retryAfter)
        ? retryAfter * 1_000
        : backoff;
      await sleep(minimumDelay + Math.floor(random() * 250));
    }
  }
}

function pageTitle(page: Parameters<typeof isFullPage>[0]) {
  if (!isFullPage(page)) {
    return "Page sans titre";
  }

  for (const property of Object.values(page.properties)) {
    if (property.type === "title") {
      const title = property.title.map((item) => item.plain_text).join("").trim();
      return title || "Page sans titre";
    }
  }

  return "Page sans titre";
}

export class NotionGateway {
  private readonly client: NotionClientLike;

  constructor(client?: NotionClientLike) {
    if (client) {
      this.client = client;
      return;
    }

    const auth = process.env.NOTION_TOKEN;
    if (!auth) {
      throw new Error("NOTION_TOKEN n’est pas configuré.");
    }

    this.client = new Client({
      auth,
      notionVersion: NOTION_VERSION,
      retry: false,
      timeoutMs: 30_000,
      logger: () => undefined,
    });
  }

  async searchPages(query: string, cursor?: string) {
    const response = await withNotionRetry(() =>
      this.client.search({
        query: query || undefined,
        filter: { property: "object", value: "page" },
        start_cursor: cursor,
        page_size: 20,
        sort: { timestamp: "last_edited_time", direction: "descending" },
      }),
    );

    return {
      pages: response.results.filter(isFullPage).map((page) => ({
        id: page.id,
        title: pageTitle(page),
        url: page.url,
      })),
      nextCursor: response.has_more ? response.next_cursor : null,
    };
  }

  async createChildPage(parentPageId: string, title: string) {
    const page = await withNotionRetry(() =>
      this.client.pages.create({
        parent: { type: "page_id", page_id: parentPageId },
        properties: {
          title: {
            type: "title",
            title: [{ type: "text", text: { content: title } }],
          },
        },
      }),
    );

    return {
      pageId: page.id,
      pageUrl: "url" in page ? page.url : undefined,
    };
  }

  async appendBlocks(blockId: string, children: NotionBlock[]) {
    const response = await withNotionRetry(() =>
      this.client.blocks.children.append({
        block_id: blockId,
        children: children as BlockObjectRequest[],
      }),
    );
    const toggle = response.results.find(
      (block) => isFullBlock(block) && block.type === "toggle",
    );

    return {
      toggleBlockId:
        toggle && isFullBlock(toggle) && toggle.type === "toggle"
          ? toggle.id
          : undefined,
    };
  }
}

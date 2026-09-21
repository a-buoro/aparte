import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const notionMocks = vi.hoisted(() => ({
  searchPages: vi.fn(),
  createChildPage: vi.fn(),
  appendBlocks: vi.fn(),
}));

vi.mock("@/lib/notion/client", () => ({
  NotionGateway: class {
    searchPages = notionMocks.searchPages;
    createChildPage = notionMocks.createChildPage;
    appendBlocks = notionMocks.appendBlocks;
  },
  notionErrorStatus: () => undefined,
}));

import { GET, POST } from "@/app/api/notion/pages/route";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

const origin = "https://aparte.example";

async function authenticatedRequest(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("cookie", `${SESSION_COOKIE}=${await createSessionToken()}`);
  headers.set("origin", origin);
  return new NextRequest(`${origin}${path}`, {
    method: init?.method,
    body: init?.body,
    headers,
  });
}

describe("routes Notion", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET =
      "test-secret-with-at-least-thirty-two-characters";
    process.env.NOTION_TOKEN = "notion-test-token";
    vi.clearAllMocks();
  });

  it("exige une session pour la recherche", async () => {
    const response = await GET(
      new NextRequest(`${origin}/api/notion/pages?q=entretien`),
    );
    expect(response.status).toBe(401);
  });

  it("recherche les pages avec pagination", async () => {
    notionMocks.searchPages.mockResolvedValue({
      pages: [{ id: "page-id", title: "Entretiens" }],
      nextCursor: "cursor-2",
    });
    const response = await GET(
      await authenticatedRequest(
        "/api/notion/pages?q=entretien&cursor=cursor-1",
      ),
    );

    expect(response.status).toBe(200);
    expect(notionMocks.searchPages).toHaveBeenCalledWith(
      "entretien",
      "cursor-1",
    );
  });

  it("crée une page enfant", async () => {
    notionMocks.createChildPage.mockResolvedValue({
      pageId: "33333333-3333-3333-3333-333333333333",
      pageUrl: "https://www.notion.so/Page-333",
    });
    const response = await POST(
      await authenticatedRequest("/api/notion/pages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          operation: "create",
          parentPageId: "11111111-1111-1111-1111-111111111111",
          title: "2026-09-21 — Entretien",
        }),
      }),
    );

    expect(response.status).toBe(201);
    expect(notionMocks.createChildPage).toHaveBeenCalledTimes(1);
  });

  it("refuse plus de 100 blocs par lot", async () => {
    const children = Array.from({ length: 101 }, () => ({
      object: "block",
      type: "paragraph",
      paragraph: { rich_text: [] },
    }));
    const response = await POST(
      await authenticatedRequest("/api/notion/pages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          operation: "append",
          blockId: "33333333-3333-3333-3333-333333333333",
          children,
        }),
      }),
    );

    expect(response.status).toBe(400);
    expect(notionMocks.appendBlocks).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, vi } from "vitest";

import { NotionGateway, withNotionRetry } from "@/lib/notion/client";

describe("withNotionRetry", () => {
  it.each([429, 529])(
    "respecte Retry-After pour le statut %s",
    async (status) => {
      const sleep = vi.fn().mockResolvedValue(undefined);
      const operation = vi
        .fn()
        .mockRejectedValueOnce({
          status,
          headers: new Headers({ "Retry-After": "2" }),
        })
        .mockResolvedValue("ok");

      await expect(
        withNotionRetry(operation, {
          sleep,
          random: () => 0.4,
        }),
      ).resolves.toBe("ok");
      expect(sleep).toHaveBeenCalledWith(2_100);
      expect(operation).toHaveBeenCalledTimes(2);
    },
  );

  it("utilise un backoff exponentiel avec jitter sans en-tête", async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const operation = vi
      .fn()
      .mockRejectedValueOnce({ status: 529, headers: {} })
      .mockRejectedValueOnce({ status: 529, headers: {} })
      .mockResolvedValue("ok");

    await withNotionRetry(operation, {
      sleep,
      random: () => 0,
    });
    expect(sleep.mock.calls).toEqual([[350], [700]]);
  });
});

describe("NotionGateway", () => {
  it("recherche uniquement les pages et mappe leur titre", async () => {
    const search = vi.fn().mockResolvedValue({
      object: "list",
      results: [
        {
          object: "page",
          id: "11111111-1111-1111-1111-111111111111",
          url: "https://www.notion.so/Page-111",
          properties: {
            title: {
              id: "title",
              type: "title",
              title: [{ plain_text: "Entretiens" }],
            },
          },
        },
      ],
      has_more: true,
      next_cursor: "22222222-2222-2222-2222-222222222222",
    });
    const gateway = new NotionGateway({
      search,
      pages: { create: vi.fn() },
      blocks: { children: { append: vi.fn() } },
    } as never);

    await expect(gateway.searchPages("Entre", undefined)).resolves.toEqual({
      pages: [
        {
          id: "11111111-1111-1111-1111-111111111111",
          title: "Entretiens",
          url: "https://www.notion.so/Page-111",
        },
      ],
      nextCursor: "22222222-2222-2222-2222-222222222222",
    });
    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({
        query: "Entre",
        filter: { property: "object", value: "page" },
        page_size: 20,
      }),
    );
  });

  it("crée une sous-page puis retrouve l’identifiant du toggle", async () => {
    const create = vi.fn().mockResolvedValue({
      object: "page",
      id: "33333333-3333-3333-3333-333333333333",
      url: "https://www.notion.so/Page-333",
    });
    const append = vi.fn().mockResolvedValue({
      results: [
        {
          object: "block",
          id: "44444444-4444-4444-4444-444444444444",
          type: "toggle",
          toggle: { rich_text: [] },
        },
      ],
    });
    const gateway = new NotionGateway({
      search: vi.fn(),
      pages: { create },
      blocks: { children: { append } },
    } as never);

    await expect(
      gateway.createChildPage(
        "11111111-1111-1111-1111-111111111111",
        "2026-09-21 — Entretien",
      ),
    ).resolves.toEqual({
      pageId: "33333333-3333-3333-3333-333333333333",
      pageUrl: "https://www.notion.so/Page-333",
    });

    await expect(
      gateway.appendBlocks("33333333-3333-3333-3333-333333333333", [
        {
          object: "block",
          type: "toggle",
          toggle: { rich_text: [] },
        },
      ]),
    ).resolves.toEqual({
      toggleBlockId: "44444444-4444-4444-4444-444444444444",
    });
  });
});

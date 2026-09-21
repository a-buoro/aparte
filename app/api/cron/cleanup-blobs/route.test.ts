import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listMock = vi.hoisted(() => vi.fn());
const delMock = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob", () => ({
  list: listMock,
  del: delMock,
}));

import { GET } from "@/app/api/cron/cleanup-blobs/route";

const secret = "cron-secret-at-least-16";
const now = Date.now();

function request(authorization?: string) {
  return new NextRequest("https://aparte.example/api/cron/cleanup-blobs", {
    headers: authorization ? { authorization } : {},
  });
}

describe("nettoyage quotidien des Blobs orphelins", () => {
  beforeEach(() => {
    process.env.CRON_SECRET = secret;
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
    process.env.BLOB_STORE_ID = "store_test";
    vi.clearAllMocks();
    delMock.mockResolvedValue(undefined);
  });

  it("refuse un appel sans le secret", async () => {
    const response = await GET(request("Bearer autre-secret"));
    expect(response.status).toBe(401);
    expect(listMock).not.toHaveBeenCalled();
  });

  it("reste inactif si CRON_SECRET est absent", async () => {
    delete process.env.CRON_SECRET;
    const response = await GET(request(`Bearer ${secret}`));
    expect(response.status).toBe(503);
    expect(listMock).not.toHaveBeenCalled();
  });

  it("supprime seulement les audios de plus de 24 h et ne renvoie aucune URL", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const staleUrl =
      "https://store.public.blob.vercel-storage.com/interviews/audio-stale.mp4";
    listMock
      .mockResolvedValueOnce({
        blobs: [
          {
            url: staleUrl,
            pathname: "interviews/audio-stale.mp4",
            uploadedAt: new Date(now - 25 * 60 * 60 * 1000),
          },
        ],
        hasMore: true,
        cursor: "next",
      })
      .mockResolvedValueOnce({
        blobs: [
          {
            url: "https://store.public.blob.vercel-storage.com/interviews/audio-recent.webm",
            pathname: "interviews/audio-recent.webm",
            uploadedAt: new Date(now - 60 * 60 * 1000),
          },
        ],
        hasMore: false,
      });

    const response = await GET(request(`Bearer ${secret}`));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ deleted: 1, kept: 1 });
    expect(JSON.stringify(body)).not.toContain("blob.vercel-storage.com");
    expect(listMock).toHaveBeenCalledWith(
      expect.objectContaining({
        prefix: "interviews/",
        token: "vercel_blob_rw_test",
        storeId: "store_test",
      }),
    );
    expect(delMock).toHaveBeenCalledTimes(1);
    expect(delMock.mock.calls[0][0]).toEqual([staleUrl]);
    expect(delMock.mock.calls[0][1]).toMatchObject({
      token: "vercel_blob_rw_test",
      storeId: "store_test",
    });
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const providerMocks = vi.hoisted(() => ({
  submit: vi.fn(),
  get: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/lib/transcription/assemblyai", () => ({
  AssemblyAIProvider: class {
    submit = providerMocks.submit;
    get = providerMocks.get;
    delete = providerMocks.delete;
  },
}));

import { DELETE, GET } from "@/app/api/transcriptions/[id]/route";
import { POST } from "@/app/api/transcriptions/route";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

const origin = "https://aparte.example";
const blobUrl =
  "https://store.public.blob.vercel-storage.com/interviews/audio-random.webm";

async function authenticatedRequest(path: string, init?: RequestInit) {
  const token = await createSessionToken();
  const headers = new Headers(init?.headers);
  headers.set("cookie", `${SESSION_COOKIE}=${token}`);
  headers.set("origin", origin);

  return new NextRequest(`${origin}${path}`, {
    method: init?.method,
    body: init?.body,
    headers,
  });
}

describe("routes de transcription", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET =
      "test-secret-with-at-least-thirty-two-characters";
    process.env.ASSEMBLYAI_API_KEY = "assembly-test-key";
    vi.clearAllMocks();
  });

  it("refuse la création sans session", async () => {
    const response = await POST(
      new NextRequest(`${origin}/api/transcriptions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin,
        },
        body: JSON.stringify({ blobUrl }),
      }),
    );

    expect(response.status).toBe(401);
    expect(providerMocks.submit).not.toHaveBeenCalled();
  });

  it("crée un job à partir de la seule URL Blob", async () => {
    providerMocks.submit.mockResolvedValue({
      transcriptId: "transcript_123",
    });
    const response = await POST(
      await authenticatedRequest("/api/transcriptions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ blobUrl }),
      }),
    );

    expect(response.status).toBe(202);
    await expect(response.json()).resolves.toEqual({
      transcriptId: "transcript_123",
      status: "queued",
    });
    expect(providerMocks.submit).toHaveBeenCalledWith(blobUrl);
  });

  it("retourne le statut et supprime ensuite le transcript", async () => {
    providerMocks.get.mockResolvedValue({
      status: "completed",
      language: "en",
      utterances: [],
    });
    const context = { params: Promise.resolve({ id: "transcript_123" }) };

    const statusResponse = await GET(
      await authenticatedRequest("/api/transcriptions/transcript_123"),
      context,
    );
    expect(statusResponse.status).toBe(200);
    await expect(statusResponse.json()).resolves.toMatchObject({
      status: "completed",
      language: "en",
    });

    const deleteResponse = await DELETE(
      await authenticatedRequest("/api/transcriptions/transcript_123", {
        method: "DELETE",
      }),
      context,
    );
    expect(deleteResponse.status).toBe(204);
    expect(providerMocks.delete).toHaveBeenCalledWith("transcript_123");
  });
});

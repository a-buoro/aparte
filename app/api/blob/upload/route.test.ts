import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const handleUploadMock = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob/client", () => ({
  handleUpload: handleUploadMock,
}));

import { POST } from "@/app/api/blob/upload/route";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";

const origin = "https://aparte.example";
const validBody = {
  type: "blob.generate-client-token",
  payload: {
    pathname:
      "interviews/audio-9ae8eecf-608e-4e80-97ad-3d4a144a9c02.webm",
    multipart: true,
    clientPayload: null,
  },
};

async function requestWith(body: unknown, authenticated: boolean) {
  const token = authenticated ? await createSessionToken() : "";
  return new NextRequest(`${origin}/api/blob/upload`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: token ? `${SESSION_COOKIE}=${token}` : "",
      origin,
    },
    body: JSON.stringify(body),
  });
}

describe("route de jeton Vercel Blob", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET =
      "test-secret-with-at-least-thirty-two-characters";
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
    vi.clearAllMocks();
    handleUploadMock.mockImplementation(async (options) => {
      await options.onBeforeGenerateToken(
        options.body.payload.pathname,
        null,
        options.body.payload.multipart,
      );
      return {
        type: "blob.generate-client-token",
        clientToken: "signed-client-token",
      };
    });
  });

  it("refuse de signer un upload sans session", async () => {
    const response = await POST(await requestWith(validBody, false));
    expect(response.status).toBe(401);
    expect(handleUploadMock).not.toHaveBeenCalled();
  });

  it("ne signe qu’un nom audio aléatoire et multipart", async () => {
    const response = await POST(await requestWith(validBody, true));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      clientToken: "signed-client-token",
    });
  });

  it("refuse un nom contenant des informations métier", async () => {
    const response = await POST(
      await requestWith(
        {
          ...validBody,
          payload: {
            ...validBody.payload,
            pathname: "interviews/camille-entretien.webm",
          },
        },
        true,
      ),
    );
    expect(response.status).toBe(400);
  });
});

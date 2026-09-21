import { beforeEach, describe, expect, it, vi } from "vitest";

const uploadMock = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob/client", () => ({
  upload: uploadMock,
}));

import { uploadRecording } from "@/lib/blob/client";
import type { RecoveredRecording } from "@/lib/indexed-db/types";

describe("upload audio direct", () => {
  beforeEach(() => vi.clearAllMocks());

  it("envoie le Blob multipart directement avec un nom sans PII", async () => {
    uploadMock.mockImplementation(
      async (
        _pathname: string,
        _blob: Blob,
        options: { onUploadProgress: (value: { percentage: number }) => void },
      ) => {
        options.onUploadProgress({ percentage: 42 });
        return {
          url: "https://store.public.blob.vercel-storage.com/audio-random.webm",
        };
      },
    );
    const progress = vi.fn();
    const recovered: RecoveredRecording = {
      recording: {
        localId: "local-private-id",
        createdAt: 1,
        updatedAt: 1,
        status: "recorded",
        mimeType: "audio/webm;codecs=opus",
        durationMs: 10_000,
        sizeBytes: 5,
        consent: true,
        intervieweeName: "Nom à ne jamais envoyer",
      },
      blob: new Blob(["audio"], { type: "audio/webm;codecs=opus" }),
      chunkCount: 1,
    };

    await expect(uploadRecording(recovered, progress)).resolves.toBe(
      "https://store.public.blob.vercel-storage.com/audio-random.webm",
    );

    const [pathname, body, options] = uploadMock.mock.calls[0];
    expect(pathname).toMatch(
      /^interviews\/audio-[0-9a-f-]{36}\.webm$/,
    );
    expect(pathname).not.toContain("Nom");
    expect(pathname).not.toContain(recovered.recording.localId);
    expect(body).toBe(recovered.blob);
    expect(options).toMatchObject({
      access: "public",
      handleUploadUrl: "/api/blob/upload",
      multipart: true,
      contentType: "audio/webm",
    });
    expect(progress).toHaveBeenCalledWith(42);
  });
});

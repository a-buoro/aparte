"use client";

import { upload } from "@vercel/blob/client";

import type { RecoveredRecording } from "@/lib/indexed-db/types";

export async function uploadRecording(
  recovered: RecoveredRecording,
  onProgress: (percentage: number) => void,
  abortSignal?: AbortSignal,
) {
  const contentType = recovered.recording.mimeType.split(";")[0] || "audio/mp4";
  const extension = contentType === "audio/webm" ? "webm" : "mp4";
  const pathname = `interviews/audio-${crypto.randomUUID()}.${extension}`;

  const result = await upload(pathname, recovered.blob, {
    access: "public",
    handleUploadUrl: "/api/blob/upload",
    multipart: true,
    contentType,
    abortSignal,
    onUploadProgress: ({ percentage }) => {
      onProgress(Math.max(0, Math.min(100, percentage)));
    },
  });

  return result.url;
}

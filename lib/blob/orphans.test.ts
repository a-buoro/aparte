import { describe, expect, it } from "vitest";

import {
  ORPHAN_BLOB_MAX_AGE_MS,
  selectOrphanBlobUrls,
} from "@/lib/blob/orphans";

const now = Date.parse("2026-09-21T12:00:00.000Z");

function blob(pathname: string, ageMs: number) {
  return {
    url: `https://store.public.blob.vercel-storage.com/${pathname}`,
    pathname,
    uploadedAt: new Date(now - ageMs),
  };
}

describe("sélection des Blobs audio orphelins", () => {
  it("ne retient que les audios d’entretien plus vieux que 24 h", () => {
    const recent = blob(
      "interviews/audio-recent.mp4",
      ORPHAN_BLOB_MAX_AGE_MS,
    );
    const stale = blob(
      "interviews/audio-stale.webm",
      ORPHAN_BLOB_MAX_AGE_MS + 1,
    );
    const other = blob("notes/fichier.txt", ORPHAN_BLOB_MAX_AGE_MS * 3);

    const result = selectOrphanBlobUrls([recent, stale, other], now);

    expect(result.orphans).toEqual([stale.url]);
    expect(result.kept).toBe(2);
  });

  it("conserve un Blob dont la date est illisible", () => {
    const result = selectOrphanBlobUrls(
      [
        {
          url: "https://store.public.blob.vercel-storage.com/interviews/audio.mp4",
          pathname: "interviews/audio.mp4",
          uploadedAt: new Date(Number.NaN),
        },
      ],
      now,
    );

    expect(result).toEqual({ orphans: [], kept: 1 });
  });
});

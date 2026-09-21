import "fake-indexeddb/auto";

import { describe, expect, it } from "vitest";

import {
  appendChunk,
  createRecording,
  deleteLocalRecording,
  finalizeRecording,
  getRecordingJob,
  getRecoveredRecording,
} from "@/lib/indexed-db/recordings";

describe("dépôt IndexedDB", () => {
  it("reconstruit les chunks et initialise la reprise Notion", async () => {
    const recording = await createRecording(
      {
        consent: true,
        intervieweeName: "Camille",
        topic: "Recherche",
      },
      "audio/webm;codecs=opus",
      1_000,
    );

    await appendChunk(
      recording.localId,
      0,
      new Blob(["premier"], { type: recording.mimeType }),
      2_000,
    );
    await appendChunk(
      recording.localId,
      1,
      new Blob(["second"], { type: recording.mimeType }),
      3_000,
    );
    await finalizeRecording(recording.localId, 12_000);

    const recovered = await getRecoveredRecording(recording.localId);
    expect(recovered).toMatchObject({
      chunkCount: 2,
      recording: {
        status: "recorded",
        durationMs: 12_000,
        sizeBytes: 13,
      },
    });
    expect(await recovered?.blob.text()).toBe("premiersecond");
    expect(await getRecordingJob(recording.localId)).toMatchObject({
      stage: "recorded",
      notionLastAppendedBatchIndex: -1,
    });

    await deleteLocalRecording(recording.localId);
    expect(await getRecoveredRecording(recording.localId)).toBeUndefined();
  });
});

import "fake-indexeddb/auto";

import { describe, expect, it } from "vitest";

import {
  appendChunk,
  completeNotionPublication,
  createRecording,
  deleteLocalRecording,
  finalizeRecording,
  getRecordingJob,
  getRecoveredRecording,
  saveNotionBatchProgress,
  saveNotionPage,
  saveSummaryResult,
  saveTranscriptionResult,
  updateRecordingJob,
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
      speakerRolesSwapped: false,
      notionLastAppendedBatchIndex: -1,
    });

    await updateRecordingJob(recording.localId, {
      stage: "transcribing",
      blobUrl:
        "https://store.public.blob.vercel-storage.com/audio-random.webm",
      transcriptId: "transcript_123",
      transcriptionStatus: "processing",
      cleanupPending: { blob: true, transcript: false },
    });
    await saveTranscriptionResult(recording.localId, {
      language: "fr",
      utterances: [
        {
          speaker: "A",
          text: "Bonjour",
          start: 0,
          end: 800,
          confidence: 0.98,
        },
      ],
    });
    expect(await getRecordingJob(recording.localId)).toMatchObject({
      stage: "reviewing",
      language: "fr",
      utterances: [{ speaker: "A", text: "Bonjour" }],
      cleanupPending: { blob: true, transcript: true },
    });
    expect((await getRecoveredRecording(recording.localId))?.chunkCount).toBe(2);

    await saveSummaryResult(
      recording.localId,
      {
        title: "Entretien recherche",
        language: "fr",
        interviewee: "Camille",
        context_summary: "Échange sur la recherche.",
        questions: [
          {
            question: "Quel est le besoin ?",
            summary: "Comprendre les usages.",
            start_ms: 0,
          },
        ],
        key_points: ["Besoin explicite"],
        action_items: [],
      },
      "auto",
    );
    expect(await getRecordingJob(recording.localId)).toMatchObject({
      stage: "publishing",
      summaryLanguagePreference: "auto",
      summary: {
        title: "Entretien recherche",
        language: "fr",
      },
    });
    expect((await getRecoveredRecording(recording.localId))?.chunkCount).toBe(2);

    await saveNotionPage(recording.localId, {
      pageId: "33333333-3333-3333-3333-333333333333",
      pageUrl: "https://www.notion.so/Page-333",
    });
    await saveNotionBatchProgress(
      recording.localId,
      0,
      "44444444-4444-4444-4444-444444444444",
    );
    await saveNotionBatchProgress(recording.localId, 1);
    expect(await getRecordingJob(recording.localId)).toMatchObject({
      notionPageId: "33333333-3333-3333-3333-333333333333",
      notionTranscriptToggleId:
        "44444444-4444-4444-4444-444444444444",
      notionLastAppendedBatchIndex: 1,
    });
    await completeNotionPublication(
      recording.localId,
      "https://www.notion.so/Page-333",
    );
    const receipt = await getRecordingJob(recording.localId);
    expect(receipt).toMatchObject({
      stage: "done",
      notionPageUrl: "https://www.notion.so/Page-333",
      notionPageId: "33333333-3333-3333-3333-333333333333",
      cleanupPending: { blob: false, transcript: false },
    });
    expect(receipt?.blobUrl).toBeUndefined();
    expect(receipt?.transcriptId).toBeUndefined();
    expect(receipt?.utterances).toBeUndefined();
    expect(receipt?.summary).toBeUndefined();
    expect(await getRecoveredRecording(recording.localId)).toBeUndefined();

    await deleteLocalRecording(recording.localId);
    expect(await getRecordingJob(recording.localId)).toBeUndefined();
  });
});

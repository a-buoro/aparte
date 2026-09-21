import { openDB, type DBSchema, type IDBPDatabase } from "idb";

import type {
  AudioChunk,
  Recording,
  RecordingDraft,
  RecordingJob,
  RecoveredRecording,
  TranscriptUtterance,
} from "@/lib/indexed-db/types";
import type {
  InterviewSummary,
  SummaryLanguagePreference,
} from "@/lib/summaries/schema";
import type { NotionPageChoice } from "@/lib/notion/types";

interface ApartesDatabase extends DBSchema {
  recordings: {
    key: string;
    value: Recording;
    indexes: { "by-updated": number };
  };
  chunks: {
    key: string;
    value: AudioChunk;
    indexes: { "by-recording": string };
  };
  jobs: {
    key: string;
    value: RecordingJob;
    indexes: { "by-updated": number };
  };
}

let databasePromise: Promise<IDBPDatabase<ApartesDatabase>> | undefined;

function database() {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB n’est pas disponible dans ce navigateur.");
  }

  databasePromise ??= openDB<ApartesDatabase>("aparte-recordings", 1, {
    upgrade(db) {
      const recordings = db.createObjectStore("recordings", {
        keyPath: "localId",
      });
      recordings.createIndex("by-updated", "updatedAt");

      const chunks = db.createObjectStore("chunks", { keyPath: "id" });
      chunks.createIndex("by-recording", "localId");

      const jobs = db.createObjectStore("jobs", { keyPath: "localId" });
      jobs.createIndex("by-updated", "updatedAt");
    },
  });

  return databasePromise;
}

export async function createRecording(
  draft: RecordingDraft,
  mimeType: string,
  now = Date.now(),
) {
  const localId = crypto.randomUUID();
  const recording: Recording = {
    ...draft,
    localId,
    createdAt: now,
    updatedAt: now,
    status: "recording",
    mimeType,
    durationMs: 0,
    sizeBytes: 0,
  };

  await (await database()).put("recordings", recording);
  return recording;
}

export async function appendChunk(
  localId: string,
  sequence: number,
  blob: Blob,
  now = Date.now(),
) {
  if (blob.size === 0) {
    return;
  }

  const db = await database();
  const transaction = db.transaction(["recordings", "chunks"], "readwrite");
  const recording = await transaction.objectStore("recordings").get(localId);

  if (!recording) {
    transaction.abort();
    throw new Error("Enregistrement local introuvable.");
  }

  const chunk: AudioChunk = {
    id: `${localId}:${sequence.toString().padStart(8, "0")}`,
    localId,
    sequence,
    createdAt: now,
    blob,
    sizeBytes: blob.size,
  };

  await transaction.objectStore("chunks").put(chunk);
  await transaction.objectStore("recordings").put({
    ...recording,
    updatedAt: now,
    sizeBytes: recording.sizeBytes + blob.size,
  });
  await transaction.done;
}

export async function updateRecordingStatus(
  localId: string,
  status: Recording["status"],
  durationMs: number,
) {
  const db = await database();
  const recording = await db.get("recordings", localId);

  if (!recording) {
    throw new Error("Enregistrement local introuvable.");
  }

  await db.put("recordings", {
    ...recording,
    status,
    durationMs,
    updatedAt: Date.now(),
  });
}

export async function updateRecordingNotionParent(
  localId: string,
  page: NotionPageChoice,
) {
  const db = await database();
  const recording = await db.get("recordings", localId);

  if (!recording) {
    throw new Error("Enregistrement local introuvable.");
  }

  const updated: Recording = {
    ...recording,
    notionParentPageId: page.id,
    notionParentPageTitle: page.title,
    updatedAt: Date.now(),
  };
  await db.put("recordings", updated);
  return updated;
}

export async function finalizeRecording(localId: string, durationMs: number) {
  const db = await database();
  const transaction = db.transaction(["recordings", "jobs"], "readwrite");
  const recording = await transaction.objectStore("recordings").get(localId);
  const now = Date.now();

  if (!recording) {
    transaction.abort();
    throw new Error("Enregistrement local introuvable.");
  }

  await transaction.objectStore("recordings").put({
    ...recording,
    status: "recorded",
    durationMs,
    updatedAt: now,
  });
  await transaction.objectStore("jobs").put({
    localId,
    stage: "recorded",
    updatedAt: now,
    speakerRolesSwapped: false,
    notionLastAppendedBatchIndex: -1,
    cleanupPending: {
      blob: false,
      transcript: false,
    },
  });
  await transaction.done;
}

export async function getRecoveredRecording(
  localId: string,
): Promise<RecoveredRecording | undefined> {
  const db = await database();
  const recording = await db.get("recordings", localId);

  if (!recording) {
    return undefined;
  }

  const chunks = await db.getAllFromIndex("chunks", "by-recording", localId);
  chunks.sort((left, right) => left.sequence - right.sequence);

  return {
    recording,
    blob: new Blob(
      chunks.map((chunk) => chunk.blob),
      { type: recording.mimeType },
    ),
    chunkCount: chunks.length,
  };
}

export async function listRecoverableRecordings() {
  const recordings = await (await database()).getAll("recordings");
  return recordings.sort((left, right) => right.updatedAt - left.updatedAt);
}

export async function getRecordingJob(localId: string) {
  return (await database()).get("jobs", localId);
}

export async function updateRecordingJob(
  localId: string,
  updates: Partial<Omit<RecordingJob, "localId">>,
) {
  const db = await database();
  const job = await db.get("jobs", localId);

  if (!job) {
    throw new Error("Traitement local introuvable.");
  }

  const updated: RecordingJob = {
    ...job,
    ...updates,
    localId,
    updatedAt: Date.now(),
    speakerRolesSwapped:
      updates.speakerRolesSwapped ?? job.speakerRolesSwapped ?? false,
    cleanupPending: updates.cleanupPending ?? job.cleanupPending,
  };

  await db.put("jobs", updated);
  return updated;
}

export async function saveTranscriptionResult(
  localId: string,
  result: {
    language: string;
    utterances: TranscriptUtterance[];
  },
) {
  return updateRecordingJob(localId, {
    stage: "reviewing",
    language: result.language,
    utterances: result.utterances,
    transcriptionStatus: undefined,
    error: undefined,
    cleanupPending: {
      blob: true,
      transcript: true,
    },
  });
}

export async function saveSummaryResult(
  localId: string,
  summary: InterviewSummary,
  languagePreference: SummaryLanguagePreference,
) {
  return updateRecordingJob(localId, {
    stage: "publishing",
    summary,
    summaryLanguagePreference: languagePreference,
    summaryGeneratedAt: Date.now(),
    error: undefined,
  });
}

export async function saveNotionPage(
  localId: string,
  page: { pageId: string; pageUrl?: string },
) {
  return updateRecordingJob(localId, {
    stage: "publishing",
    notionPageId: page.pageId,
    notionPageUrl: page.pageUrl,
    error: undefined,
  });
}

export async function saveNotionBatchProgress(
  localId: string,
  batchIndex: number,
  toggleBlockId?: string,
) {
  const job = await getRecordingJob(localId);
  return updateRecordingJob(localId, {
    stage: "publishing",
    notionLastAppendedBatchIndex: batchIndex,
    notionTranscriptToggleId:
      toggleBlockId ?? job?.notionTranscriptToggleId,
    error: undefined,
  });
}

export async function completeNotionPublication(
  localId: string,
  pageUrl: string,
) {
  const db = await database();
  const existing = await db.get("jobs", localId);

  if (!existing) {
    throw new Error("Traitement local introuvable.");
  }

  const now = Date.now();
  const transaction = db.transaction(
    ["recordings", "chunks", "jobs"],
    "readwrite",
  );
  const chunkKeys = await transaction
    .objectStore("chunks")
    .index("by-recording")
    .getAllKeys(localId);

  await Promise.all(
    chunkKeys.map((key) => transaction.objectStore("chunks").delete(key)),
  );
  await transaction.objectStore("recordings").delete(localId);
  const receipt: RecordingJob = {
    localId,
    stage: "done",
    updatedAt: now,
    speakerRolesSwapped: false,
    notionPageId: existing.notionPageId,
    notionPageUrl: pageUrl,
    notionLastAppendedBatchIndex: existing.notionLastAppendedBatchIndex,
    cleanupPending: {
      blob: false,
      transcript: false,
    },
  };
  await transaction.objectStore("jobs").put(receipt);
  await transaction.done;
  return receipt;
}

export async function deleteLocalRecording(localId: string) {
  const db = await database();
  const transaction = db.transaction(
    ["recordings", "chunks", "jobs"],
    "readwrite",
  );
  const chunks = await transaction
    .objectStore("chunks")
    .index("by-recording")
    .getAllKeys(localId);

  await Promise.all(
    chunks.map((key) => transaction.objectStore("chunks").delete(key)),
  );
  await transaction.objectStore("recordings").delete(localId);
  await transaction.objectStore("jobs").delete(localId);
  await transaction.done;
}

export async function getStorageEstimate() {
  if (!navigator.storage?.estimate) {
    return undefined;
  }

  const estimate = await navigator.storage.estimate();
  return {
    usage: estimate.usage ?? 0,
    quota: estimate.quota ?? 0,
    remaining: Math.max(0, (estimate.quota ?? 0) - (estimate.usage ?? 0)),
  };
}

export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) {
    return false;
  }

  return navigator.storage.persist();
}

export function resetDatabaseConnectionForTests() {
  databasePromise = undefined;
}

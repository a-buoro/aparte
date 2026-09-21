export type RecordingStatus = "recording" | "paused" | "recorded";

export type Recording = {
  localId: string;
  createdAt: number;
  updatedAt: number;
  status: RecordingStatus;
  mimeType: string;
  durationMs: number;
  sizeBytes: number;
  consent: true;
  intervieweeName?: string;
  topic?: string;
  notionParentPageId?: string;
};

export type AudioChunk = {
  id: string;
  localId: string;
  sequence: number;
  createdAt: number;
  blob: Blob;
  sizeBytes: number;
};

export type JobStage =
  | "recorded"
  | "uploading"
  | "transcribing"
  | "reviewing"
  | "summarizing"
  | "publishing"
  | "done";

export type RecordingJob = {
  localId: string;
  stage: JobStage;
  updatedAt: number;
  blobUrl?: string;
  transcriptId?: string;
  notionPageId?: string;
  notionLastAppendedBatchIndex: number;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  cleanupPending: {
    blob: boolean;
    transcript: boolean;
  };
};

export type RecordingDraft = Pick<
  Recording,
  "consent" | "intervieweeName" | "topic" | "notionParentPageId"
>;

export type RecoveredRecording = {
  recording: Recording;
  blob: Blob;
  chunkCount: number;
};

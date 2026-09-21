import type {
  InterviewSummary,
  SummaryLanguagePreference,
} from "@/lib/summaries/schema";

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
  notionParentPageTitle?: string;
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

export type TranscriptUtterance = {
  speaker: string;
  text: string;
  start: number;
  end: number;
  confidence: number;
};

export type RecordingJob = {
  localId: string;
  stage: JobStage;
  updatedAt: number;
  blobUrl?: string;
  transcriptId?: string;
  transcriptionStatus?: "queued" | "processing";
  language?: string;
  utterances?: TranscriptUtterance[];
  speakerRolesSwapped: boolean;
  summary?: InterviewSummary;
  summaryLanguagePreference?: SummaryLanguagePreference;
  summaryGeneratedAt?: number;
  notionPageId?: string;
  notionPageUrl?: string;
  notionTranscriptToggleId?: string;
  notionLastAppendedBatchIndex: number;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
    step: "upload" | "transcription" | "cleanup" | "summary" | "notion";
  };
  cleanupPending: {
    blob: boolean;
    transcript: boolean;
  };
};

export type RecordingDraft = Pick<
  Recording,
  | "consent"
  | "intervieweeName"
  | "topic"
  | "notionParentPageId"
  | "notionParentPageTitle"
>;

export type RecoveredRecording = {
  recording: Recording;
  blob: Blob;
  chunkCount: number;
};

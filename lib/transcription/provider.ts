export type TranscriptUtterance = {
  speaker: string;
  text: string;
  start: number;
  end: number;
  confidence: number;
};

export type TranscriptionStatus =
  | {
      status: "queued" | "processing";
    }
  | {
      status: "completed";
      language: string;
      utterances: TranscriptUtterance[];
    }
  | {
      status: "error";
      error: string;
    };

export interface TranscriptionProvider {
  submit(blobUrl: string): Promise<{ transcriptId: string }>;
  get(transcriptId: string): Promise<TranscriptionStatus>;
  delete(transcriptId: string): Promise<void>;
}

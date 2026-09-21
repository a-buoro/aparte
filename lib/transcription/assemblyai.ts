import { AssemblyAI } from "assemblyai";

import type {
  TranscriptionProvider,
  TranscriptionStatus,
} from "@/lib/transcription/provider";

type TranscriptApi = Pick<
  AssemblyAI["transcripts"],
  "submit" | "get" | "delete"
>;

export type AssemblyAIClient = {
  transcripts: TranscriptApi;
};

export class AssemblyAIProvider implements TranscriptionProvider {
  private readonly client: AssemblyAIClient;

  constructor(client?: AssemblyAIClient) {
    if (client) {
      this.client = client;
      return;
    }

    const apiKey = process.env.ASSEMBLYAI_API_KEY;
    if (!apiKey) {
      throw new Error("ASSEMBLYAI_API_KEY n’est pas configurée.");
    }

    this.client = new AssemblyAI({ apiKey });
  }

  async submit(blobUrl: string) {
    const transcript = await this.client.transcripts.submit({
      audio_url: blobUrl,
      speaker_labels: true,
      speakers_expected: 2,
      language_detection: true,
      language_detection_options: {
        expected_languages: ["fr", "en"],
      },
    });

    return { transcriptId: transcript.id };
  }

  async get(transcriptId: string): Promise<TranscriptionStatus> {
    const transcript = await this.client.transcripts.get(transcriptId);

    if (transcript.status === "error") {
      return {
        status: "error",
        error: transcript.error || "La transcription a échoué.",
      };
    }

    if (transcript.status !== "completed") {
      return { status: transcript.status };
    }

    return {
      status: "completed",
      language: transcript.language_code || "fr",
      utterances: (transcript.utterances ?? []).map((utterance) => ({
        speaker: utterance.speaker,
        text: utterance.text,
        start: utterance.start,
        end: utterance.end,
        confidence: utterance.confidence,
      })),
    };
  }

  async delete(transcriptId: string) {
    await this.client.transcripts.delete(transcriptId);
  }
}

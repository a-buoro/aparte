import { describe, expect, it, vi } from "vitest";

import {
  AssemblyAIProvider,
  type AssemblyAIClient,
} from "@/lib/transcription/assemblyai";

describe("AssemblyAIProvider", () => {
  it("soumet exactement la configuration bilingue et deux locuteurs", async () => {
    const submit = vi.fn().mockResolvedValue({ id: "transcript_123" });
    const provider = new AssemblyAIProvider({
      transcripts: {
        submit,
        get: vi.fn(),
        delete: vi.fn(),
      },
    } as unknown as AssemblyAIClient);

    await expect(
      provider.submit(
        "https://store.public.blob.vercel-storage.com/audio-random.webm",
      ),
    ).resolves.toEqual({ transcriptId: "transcript_123" });

    expect(submit).toHaveBeenCalledWith({
      audio_url:
        "https://store.public.blob.vercel-storage.com/audio-random.webm",
      speaker_labels: true,
      speakers_expected: 2,
      language_detection: true,
      language_detection_options: {
        expected_languages: ["fr", "en"],
      },
    });
    expect(submit.mock.calls[0][0]).not.toHaveProperty("language_code");
  });

  it("réduit un résultat terminé aux données utiles", async () => {
    const get = vi.fn().mockResolvedValue({
      status: "completed",
      language_code: "fr",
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
    const provider = new AssemblyAIProvider({
      transcripts: {
        submit: vi.fn(),
        get,
        delete: vi.fn(),
      },
    } as unknown as AssemblyAIClient);

    await expect(provider.get("transcript_123")).resolves.toEqual({
      status: "completed",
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
  });

  it("supprime le transcript distant", async () => {
    const remove = vi.fn().mockResolvedValue({});
    const provider = new AssemblyAIProvider({
      transcripts: {
        submit: vi.fn(),
        get: vi.fn(),
        delete: remove,
      },
    } as unknown as AssemblyAIClient);

    await provider.delete("transcript_123");
    expect(remove).toHaveBeenCalledWith("transcript_123");
  });
});

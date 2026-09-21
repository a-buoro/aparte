import { describe, expect, it, vi } from "vitest";

import {
  estimateMistralTokens,
  MistralSummaryProvider,
  type MistralClient,
} from "@/lib/summaries/mistral";
import { SummaryOutputError } from "@/lib/summaries/provider";
import type { SummaryRequest } from "@/lib/summaries/schema";

const validSummary = {
  title: "Entretien produit",
  language: "fr" as const,
  interviewee: "Camille",
  context_summary: "Échange sur les besoins utilisateurs.",
  questions: [
    {
      question: "Quel problème faut-il résoudre ?",
      summary: "Les utilisateurs perdent du temps.",
      start_ms: 1_200,
    },
  ],
  key_points: ["Le besoin est confirmé."],
  action_items: [],
};

function inputWithText(text: string): SummaryRequest {
  return {
    languagePreference: "auto",
    detectedLanguage: "fr",
    interviewee: "Camille",
    context: "Recherche produit",
    utterances: [
      { role: "Interviewer", text: "Quel problème ?", start_ms: 1_200 },
      { role: "Interviewé", text, start_ms: 2_000 },
    ],
  };
}

function providerWith(parse: ReturnType<typeof vi.fn>, context?: number) {
  return new MistralSummaryProvider(
    { chat: { parse } } as unknown as MistralClient,
    { model: "mistral-large-latest", contextWindowTokens: context },
  );
}

describe("MistralSummaryProvider", () => {
  it("utilise chat.parse et revalide la sortie structurée", async () => {
    const parse = vi.fn().mockResolvedValue({
      choices: [{ message: { parsed: validSummary } }],
    });

    await expect(
      providerWith(parse).summarize(inputWithText("Une réponse explicite.")),
    ).resolves.toEqual(validSummary);

    const request = parse.mock.calls[0][0];
    expect(request.model).toBe("mistral-large-latest");
    expect(request.responseFormat).toBeDefined();
    expect(request.temperature).toBe(0);
    expect(request.messages[0].content).toContain("Never invent");
    expect(request.messages[0].content).toContain(
      "Write every textual field in French",
    );
  });

  it("refuse une sortie non conforme après le parsing SDK", async () => {
    const parse = vi.fn().mockResolvedValue({
      choices: [{ message: { parsed: { title: "Incomplet" } } }],
    });

    await expect(
      providerWith(parse).summarize(inputWithText("Réponse")),
    ).rejects.toBeInstanceOf(SummaryOutputError);
  });

  it("garde une transcription de plus de 15 000 mots en une passe avec Large", async () => {
    const parse = vi.fn().mockResolvedValue({
      choices: [{ message: { parsed: validSummary } }],
    });
    const longText = Array.from({ length: 15_100 }, () => "parole").join(" ");

    await providerWith(parse).summarize(inputWithText(longText));
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("utilise map/reduce quand la fenêtre configurée est dépassée", async () => {
    const parse = vi.fn().mockResolvedValue({
      choices: [{ message: { parsed: validSummary } }],
    });
    const utterances = Array.from({ length: 40 }, (_, index) => ({
      role: index % 2 === 0 ? ("Interviewer" as const) : ("Interviewé" as const),
      text: "contenu ".repeat(700),
      start_ms: index * 1_000,
    }));

    await providerWith(parse, 8_000).summarize({
      languagePreference: "fr",
      detectedLanguage: "fr",
      utterances,
    });

    expect(parse.mock.calls.length).toBeGreaterThan(1);
    expect(
      parse.mock.calls.at(-1)?.[0].messages[1].content,
    ).toContain("partial_summaries");
  });
});

describe("estimateMistralTokens", () => {
  it("fournit une estimation prudente non nulle", () => {
    expect(estimateMistralTokens("Bonjour, ça va ?")).toBeGreaterThan(4);
  });
});

import { describe, expect, it } from "vitest";

import {
  batchNotionBlocks,
  buildNotionPlan,
} from "@/lib/notion/blocks";
import type { NotionBlock } from "@/lib/notion/schema";

const recording = {
  localId: "local-id",
  createdAt: Date.UTC(2026, 8, 21),
  updatedAt: Date.UTC(2026, 8, 21),
  status: "recorded" as const,
  mimeType: "audio/webm",
  durationMs: 60_000,
  sizeBytes: 1_000,
  consent: true as const,
  intervieweeName: "Camille",
  topic: "Recherche produit",
};

const summary = {
  title: "Comprendre les usages",
  language: "fr" as const,
  interviewee: "Camille",
  context_summary: "Un échange structuré.",
  questions: [
    {
      question: "Quel est le besoin ?",
      summary: "Réduire le temps de préparation.",
      start_ms: 1_000,
    },
  ],
  key_points: ["Le besoin est confirmé."],
  action_items: [
    { text: "Tester le prototype", owner: "Camille", due: "vendredi" },
  ],
};

function richTextContents(block: NotionBlock) {
  const value = (
    block as unknown as Record<
      string,
      { rich_text: { text: { content: string } }[] }
    >
  )[block.type];
  return value.rich_text.map((item) => item.text.content);
}

describe("construction de la page Notion", () => {
  it("respecte l’ordre métier et préfixe le titre par la date", () => {
    const plan = buildNotionPlan({
      recording,
      summary,
      transcript: [
        { role: "Interviewer", text: "Question", start_ms: 1_000 },
      ],
    });
    const blocks = plan.pageBatches.flat();

    expect(plan.title).toBe("2026-09-21 — Comprendre les usages");
    expect(blocks[0].type).toBe("callout");
    expect(blocks.map((block) => block.type)).toEqual([
      "callout",
      "paragraph",
      "heading_2",
      "heading_3",
      "paragraph",
      "heading_2",
      "bulleted_list_item",
      "heading_2",
      "to_do",
      "toggle",
    ]);
  });

  it("découpe chaque fragment rich_text à 2 000 caractères", () => {
    const plan = buildNotionPlan({
      recording,
      summary: {
        ...summary,
        context_summary: "é".repeat(4_501),
      },
      transcript: [
        {
          role: "Interviewé",
          text: "réponse ".repeat(800),
          start_ms: 2_000,
        },
      ],
    });

    for (const block of [
      ...plan.pageBatches.flat(),
      ...plan.transcriptBatches.flat(),
    ]) {
      for (const content of richTextContents(block)) {
        expect(Array.from(content).length).toBeLessThanOrEqual(2_000);
      }
    }
  });

  it("forme des lots de 100 blocs maximum, y compris 101 blocs", () => {
    const blocks = Array.from(
      { length: 101 },
      () =>
        ({
          object: "block",
          type: "paragraph",
          paragraph: { rich_text: [] },
        }) satisfies NotionBlock,
    );

    expect(batchNotionBlocks(blocks).map((batch) => batch.length)).toEqual([
      100, 1,
    ]);
  });

  it("découpe une longue transcription en lots déterministes", () => {
    const plan = buildNotionPlan({
      recording,
      summary,
      transcript: Array.from({ length: 101 }, (_, index) => ({
        role: index % 2 === 0 ? ("Interviewer" as const) : ("Interviewé" as const),
        text: `Parole ${index}`,
        start_ms: index * 1_000,
      })),
    });

    expect(plan.transcriptBatches.map((batch) => batch.length)).toEqual([
      100, 1,
    ]);
  });
});

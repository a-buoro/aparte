import type { Recording } from "@/lib/indexed-db/types";
import type { NotionBlock } from "@/lib/notion/schema";
import type { InterviewSummary } from "@/lib/summaries/schema";

const RICH_TEXT_LIMIT = 2_000;
const TRANSCRIPT_CHUNK_LIMIT = 1_800;
export const NOTION_BLOCK_BATCH_SIZE = 100;

type TranscriptLine = {
  role: "Interviewer" | "Interviewé";
  text: string;
  start_ms: number;
};

function splitText(value: string, limit = RICH_TEXT_LIMIT) {
  const characters = Array.from(value);
  const chunks: string[] = [];

  for (let index = 0; index < characters.length; index += limit) {
    chunks.push(characters.slice(index, index + limit).join(""));
  }

  return chunks.length > 0 ? chunks : [""];
}

function richText(content: string, bold = false) {
  return splitText(content).map((chunk) => ({
    type: "text" as const,
    text: { content: chunk },
    ...(bold ? { annotations: { bold: true } } : {}),
  }));
}

function paragraph(content: string): NotionBlock {
  return {
    object: "block",
    type: "paragraph",
    paragraph: { rich_text: richText(content) },
  };
}

function heading2(content: string): NotionBlock {
  return {
    object: "block",
    type: "heading_2",
    heading_2: { rich_text: richText(content) },
  };
}

function heading3(content: string): NotionBlock {
  return {
    object: "block",
    type: "heading_3",
    heading_3: { rich_text: richText(content) },
  };
}

function formatTime(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1_000));
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function transcriptParagraphs(line: TranscriptLine): NotionBlock[] {
  const chunks = splitText(line.text, TRANSCRIPT_CHUNK_LIMIT);
  return chunks.map((chunk, index) => ({
    object: "block",
    type: "paragraph",
    paragraph: {
      rich_text: [
        ...richText(
          `${line.role} · ${formatTime(line.start_ms)}${index > 0 ? " (suite)" : ""} — `,
          true,
        ),
        ...richText(chunk),
      ],
    },
  }));
}

export function batchNotionBlocks(
  blocks: NotionBlock[],
  batchSize = NOTION_BLOCK_BATCH_SIZE,
) {
  const batches: NotionBlock[][] = [];
  for (let index = 0; index < blocks.length; index += batchSize) {
    batches.push(blocks.slice(index, index + batchSize));
  }
  return batches;
}

export function buildNotionPlan({
  recording,
  summary,
  transcript,
}: {
  recording: Recording;
  summary: InterviewSummary;
  transcript: TranscriptLine[];
}) {
  const date = new Date(recording.createdAt).toISOString().slice(0, 10);
  const title = `${date} — ${summary.title}`;
  const metadata = [
    recording.intervieweeName
      ? `Interviewé : ${recording.intervieweeName}`
      : undefined,
    recording.topic ? `Contexte : ${recording.topic}` : undefined,
    `Langue : ${summary.language === "fr" ? "Français" : "English"}`,
    `Enregistré le : ${date}`,
  ]
    .filter(Boolean)
    .join("\n");

  const pageBlocks: NotionBlock[] = [
    {
      object: "block",
      type: "callout",
      callout: {
        rich_text: richText(metadata),
        icon: { type: "emoji", emoji: "🎙️" },
        color: "blue_background",
      },
    },
    paragraph(summary.context_summary),
    heading2(
      summary.language === "fr" ? "Résumé par question" : "Summary by question",
    ),
  ];

  if (summary.questions.length === 0) {
    pageBlocks.push(
      paragraph(
        summary.language === "fr"
          ? "Aucune question explicite détectée."
          : "No explicit question detected.",
      ),
    );
  } else {
    for (const question of summary.questions) {
      pageBlocks.push(
        heading3(`${formatTime(question.start_ms)} — ${question.question}`),
        paragraph(question.summary),
      );
    }
  }

  pageBlocks.push(
    heading2(summary.language === "fr" ? "Points clés" : "Key points"),
  );
  if (summary.key_points.length === 0) {
    pageBlocks.push(
      paragraph(
        summary.language === "fr"
          ? "Aucun point clé supplémentaire."
          : "No additional key point.",
      ),
    );
  } else {
    for (const point of summary.key_points) {
      pageBlocks.push({
        object: "block",
        type: "bulleted_list_item",
        bulleted_list_item: { rich_text: richText(point) },
      });
    }
  }

  pageBlocks.push(
    heading2(summary.language === "fr" ? "Actions" : "Action items"),
  );
  if (summary.action_items.length === 0) {
    pageBlocks.push(
      paragraph(
        summary.language === "fr"
          ? "Aucune action explicite."
          : "No explicit action item.",
      ),
    );
  } else {
    for (const action of summary.action_items) {
      const details = [
        action.text,
        action.owner
          ? `${summary.language === "fr" ? "Responsable" : "Owner"} : ${action.owner}`
          : undefined,
        action.due
          ? `${summary.language === "fr" ? "Échéance" : "Due"} : ${action.due}`
          : undefined,
      ]
        .filter(Boolean)
        .join(" — ");
      pageBlocks.push({
        object: "block",
        type: "to_do",
        to_do: {
          rich_text: richText(details),
          checked: false,
        },
      });
    }
  }

  pageBlocks.push({
    object: "block",
    type: "toggle",
    toggle: {
      rich_text: richText(
        summary.language === "fr" ? "Transcription" : "Transcript",
      ),
    },
  });

  return {
    title,
    pageBatches: batchNotionBlocks(pageBlocks),
    transcriptBatches: batchNotionBlocks(
      transcript.flatMap(transcriptParagraphs),
    ),
  };
}

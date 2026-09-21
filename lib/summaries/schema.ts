import { z } from "zod";

export const summaryLanguageSchema = z.enum(["fr", "en"]);
export const summaryLanguagePreferenceSchema = z.enum(["auto", "fr", "en"]);

export const interviewSummarySchema = z.object({
  title: z.string().min(1).max(240),
  language: summaryLanguageSchema,
  interviewee: z.string().min(1).max(240).optional(),
  context_summary: z.string().min(1).max(8_000),
  questions: z
    .array(
      z.object({
        question: z.string().min(1).max(1_000),
        summary: z.string().min(1).max(8_000),
        start_ms: z.number().int().nonnegative(),
      }),
    )
    .max(200),
  key_points: z.array(z.string().min(1).max(2_000)).max(100),
  action_items: z
    .array(
      z.object({
        text: z.string().min(1).max(2_000),
        owner: z.string().min(1).max(240).optional(),
        due: z.string().min(1).max(240).optional(),
      }),
    )
    .max(100),
});

// Le SDK Mistral rend les propriétés optionnelles obligatoires et nullables
// dans son JSON Schema strict. Ce schéma d’échange est normalisé puis revalidé
// avec interviewSummarySchema avant toute réponse serveur.
export const mistralInterviewSummarySchema = z.object({
  title: z.string().min(1).max(240),
  language: summaryLanguageSchema,
  interviewee: z.string().min(1).max(240).nullable(),
  context_summary: z.string().min(1).max(8_000),
  questions: z
    .array(
      z.object({
        question: z.string().min(1).max(1_000),
        summary: z.string().min(1).max(8_000),
        start_ms: z.number().int().nonnegative(),
      }),
    )
    .max(200),
  key_points: z.array(z.string().min(1).max(2_000)).max(100),
  action_items: z
    .array(
      z.object({
        text: z.string().min(1).max(2_000),
        owner: z.string().min(1).max(240).nullable(),
        due: z.string().min(1).max(240).nullable(),
      }),
    )
    .max(100),
});

export type InterviewSummary = z.infer<typeof interviewSummarySchema>;
export type SummaryLanguagePreference = z.infer<
  typeof summaryLanguagePreferenceSchema
>;

export const summaryRequestSchema = z.object({
  languagePreference: summaryLanguagePreferenceSchema,
  detectedLanguage: summaryLanguageSchema.optional(),
  interviewee: z.string().min(1).max(240).optional(),
  context: z.string().max(8_000).optional(),
  utterances: z
    .array(
      z.object({
        role: z.enum(["Interviewer", "Interviewé"]),
        text: z.string().min(1).max(20_000),
        start_ms: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(20_000),
});

export type SummaryRequest = z.infer<typeof summaryRequestSchema>;

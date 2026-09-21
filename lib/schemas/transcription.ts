import { z } from "zod";

export const blobUrlSchema = z
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname.endsWith(".blob.vercel-storage.com") ||
        url.hostname === "blob.vercel-storage.com")
    );
  }, "URL Vercel Blob invalide.");

export const createTranscriptionSchema = z.object({
  blobUrl: blobUrlSchema,
});

export const transcriptIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

export const transcriptUtteranceSchema = z.object({
  speaker: z.string().min(1),
  text: z.string(),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
  confidence: z.number().min(0).max(1),
});

export const completedTranscriptionSchema = z.object({
  status: z.literal("completed"),
  language: z.string().min(1),
  utterances: z.array(transcriptUtteranceSchema),
});

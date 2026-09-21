import { NextRequest, NextResponse } from "next/server";

import { apiError, authorizeApiRequest } from "@/lib/auth/api";
import { MistralSummaryProvider } from "@/lib/summaries/mistral";
import {
  SummaryOutputError,
  SummaryTimeoutError,
} from "@/lib/summaries/provider";
import { summaryRequestSchema } from "@/lib/summaries/schema";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const unauthorized = await authorizeApiRequest(request, {
    requireOrigin: true,
  });
  if (unauthorized) {
    return unauthorized;
  }

  if (!process.env.MISTRAL_API_KEY) {
    return apiError(
      "SUMMARY_NOT_CONFIGURED",
      "Mistral AI n’est pas encore configuré.",
      503,
    );
  }

  const parsed = summaryRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return apiError(
      "INVALID_TRANSCRIPT",
      "La transcription à résumer est vide ou invalide.",
      400,
      false,
    );
  }

  try {
    const summary = await new MistralSummaryProvider().summarize(parsed.data);
    return NextResponse.json(summary);
  } catch (error) {
    if (error instanceof SummaryTimeoutError) {
      return apiError(
        "SUMMARY_TIMEOUT",
        "Mistral n’a pas répondu avant la limite de 300 secondes. Tu peux relancer uniquement cette étape.",
        504,
      );
    }

    if (error instanceof SummaryOutputError) {
      return apiError(
        "INVALID_SUMMARY_OUTPUT",
        "Mistral a retourné un résumé incomplet. Relance uniquement cette étape.",
        502,
      );
    }

    const statusCode =
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      typeof error.statusCode === "number"
        ? error.statusCode
        : undefined;

    if (statusCode === 429) {
      return apiError(
        "SUMMARY_RATE_LIMITED",
        "Mistral reçoit trop de demandes. Réessaie cette étape dans un instant.",
        429,
      );
    }

    return apiError(
      "SUMMARY_FAILED",
      "Le résumé est temporairement indisponible. Tu peux relancer uniquement cette étape.",
      502,
    );
  }
}

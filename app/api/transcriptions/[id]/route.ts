import { NextRequest, NextResponse } from "next/server";

import { apiError, authorizeApiRequest } from "@/lib/auth/api";
import { transcriptIdSchema } from "@/lib/schemas/transcription";
import { AssemblyAIProvider } from "@/lib/transcription/assemblyai";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const unauthorized = await authorizeApiRequest(request);
  if (unauthorized) {
    return unauthorized;
  }

  if (!process.env.ASSEMBLYAI_API_KEY) {
    return apiError(
      "TRANSCRIPTION_NOT_CONFIGURED",
      "AssemblyAI n’est pas encore configuré.",
      503,
    );
  }

  const parsedId = transcriptIdSchema.safeParse((await context.params).id);
  if (!parsedId.success) {
    return apiError(
      "INVALID_TRANSCRIPT_ID",
      "Identifiant de transcription invalide.",
      400,
      false,
    );
  }

  try {
    const result = await new AssemblyAIProvider().get(parsedId.data);
    return NextResponse.json(result);
  } catch {
    return apiError(
      "TRANSCRIPTION_STATUS_FAILED",
      "Le statut de transcription est temporairement indisponible.",
      502,
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const unauthorized = await authorizeApiRequest(request, {
    requireOrigin: true,
  });
  if (unauthorized) {
    return unauthorized;
  }

  if (!process.env.ASSEMBLYAI_API_KEY) {
    return apiError(
      "TRANSCRIPTION_NOT_CONFIGURED",
      "AssemblyAI n’est pas encore configuré.",
      503,
    );
  }

  const parsedId = transcriptIdSchema.safeParse((await context.params).id);
  if (!parsedId.success) {
    return apiError(
      "INVALID_TRANSCRIPT_ID",
      "Identifiant de transcription invalide.",
      400,
      false,
    );
  }

  try {
    await new AssemblyAIProvider().delete(parsedId.data);
    return new NextResponse(null, { status: 204 });
  } catch {
    return apiError(
      "TRANSCRIPT_DELETE_FAILED",
      "La copie distante de la transcription n’a pas pu être supprimée.",
      502,
    );
  }
}

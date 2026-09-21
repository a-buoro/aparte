import { NextRequest, NextResponse } from "next/server";

import { apiError, authorizeApiRequest } from "@/lib/auth/api";
import { createTranscriptionSchema } from "@/lib/schemas/transcription";
import { AssemblyAIProvider } from "@/lib/transcription/assemblyai";

export async function POST(request: NextRequest) {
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

  const parsed = createTranscriptionSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return apiError("INVALID_BLOB_URL", "URL audio invalide.", 400, false);
  }

  try {
    const provider = new AssemblyAIProvider();
    const result = await provider.submit(parsed.data.blobUrl);
    return NextResponse.json(
      { ...result, status: "queued" },
      { status: 202 },
    );
  } catch {
    return apiError(
      "TRANSCRIPTION_SUBMIT_FAILED",
      "La transcription n’a pas pu démarrer.",
      502,
    );
  }
}

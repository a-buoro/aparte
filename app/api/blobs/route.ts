import { del } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authorizeApiRequest } from "@/lib/auth/api";
import { blobUrlSchema } from "@/lib/schemas/transcription";

const deleteBlobSchema = z.object({
  blobUrl: blobUrlSchema,
});

export async function DELETE(request: NextRequest) {
  const unauthorized = await authorizeApiRequest(request, {
    requireOrigin: true,
  });
  if (unauthorized) {
    return unauthorized;
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return apiError(
      "BLOB_NOT_CONFIGURED",
      "Le stockage audio n’est pas encore configuré.",
      503,
    );
  }

  const parsed = deleteBlobSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return apiError("INVALID_BLOB_URL", "URL audio invalide.", 400, false);
  }

  try {
    await del(parsed.data.blobUrl, { token });
    return new NextResponse(null, { status: 204 });
  } catch {
    return apiError(
      "BLOB_DELETE_FAILED",
      "L’audio distant n’a pas pu être supprimé.",
      502,
    );
  }
}

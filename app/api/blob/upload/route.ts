import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextRequest, NextResponse } from "next/server";

import { apiError, authorizeApiRequest } from "@/lib/auth/api";

const AUDIO_PATH_PATTERN =
  /^interviews\/audio-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webm|mp4)$/i;

export async function POST(request: NextRequest) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return apiError(
      "BLOB_NOT_CONFIGURED",
      "Le stockage audio n’est pas encore configuré.",
      503,
    );
  }

  const body = (await request.json().catch(() => null)) as
    | HandleUploadBody
    | null;

  if (!body) {
    return apiError("INVALID_BODY", "Requête Blob invalide.", 400, false);
  }

  if (body.type === "blob.generate-client-token") {
    const unauthorized = await authorizeApiRequest(request, {
      requireOrigin: true,
    });
    if (unauthorized) {
      return unauthorized;
    }
  }

  try {
    const response = await handleUpload({
      token,
      request,
      body,
      onBeforeGenerateToken: async (pathname, _clientPayload, multipart) => {
        if (!multipart || !AUDIO_PATH_PATTERN.test(pathname)) {
          throw new Error("Demande d’envoi audio invalide.");
        }

        return {
          allowedContentTypes: ["audio/webm", "audio/mp4"],
          maximumSizeInBytes: 750 * 1024 * 1024,
          addRandomSuffix: true,
          cacheControlMaxAge: 60,
        };
      },
    });

    return NextResponse.json(response);
  } catch {
    return apiError(
      "BLOB_UPLOAD_REJECTED",
      "L’envoi direct de l’audio a été refusé.",
      400,
    );
  }
}

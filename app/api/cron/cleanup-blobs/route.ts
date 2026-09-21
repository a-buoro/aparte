import { del, list } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";

import { cronAuthorized } from "@/lib/auth/cron";
import { blobCommandOptions } from "@/lib/blob/credentials";
import {
  INTERVIEW_BLOB_PREFIX,
  selectOrphanBlobUrls,
  type ListedBlob,
} from "@/lib/blob/orphans";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DELETE_BATCH = 1_000;

async function listInterviewBlobs(
  options: NonNullable<ReturnType<typeof blobCommandOptions>>,
) {
  const blobs: ListedBlob[] = [];
  let cursor: string | undefined;

  do {
    const page = await list({
      ...options,
      prefix: INTERVIEW_BLOB_PREFIX,
      limit: DELETE_BATCH,
      cursor,
    });

    blobs.push(
      ...page.blobs.map((blob) => ({
        url: blob.url,
        pathname: blob.pathname,
        uploadedAt: blob.uploadedAt,
      })),
    );
    cursor = page.hasMore && page.cursor ? page.cursor : undefined;
  } while (cursor);

  return blobs;
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      {
        code: "CRON_NOT_CONFIGURED",
        message: "Le nettoyage planifié n’est pas configuré.",
      },
      { status: 503 },
    );
  }

  if (!cronAuthorized(request.headers.get("authorization"), secret)) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Jeton Cron invalide." },
      { status: 401 },
    );
  }

  const options = blobCommandOptions();
  if (!options) {
    return NextResponse.json(
      {
        code: "BLOB_NOT_CONFIGURED",
        message: "Le stockage audio n’est pas configuré.",
      },
      { status: 503 },
    );
  }

  try {
    const blobs = await listInterviewBlobs(options);
    const { orphans, kept } = selectOrphanBlobUrls(blobs, Date.now());

    for (let index = 0; index < orphans.length; index += DELETE_BATCH) {
      await del(orphans.slice(index, index + DELETE_BATCH), options);
    }

    return NextResponse.json({ deleted: orphans.length, kept });
  } catch {
    return NextResponse.json(
      {
        code: "BLOB_CLEANUP_FAILED",
        message: "Le nettoyage des audios orphelins a échoué.",
      },
      { status: 502 },
    );
  }
}

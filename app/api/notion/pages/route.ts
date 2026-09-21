import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authorizeApiRequest } from "@/lib/auth/api";
import { NotionGateway, notionErrorStatus } from "@/lib/notion/client";
import { notionPublishSchema } from "@/lib/notion/schema";

const searchSchema = z.object({
  q: z.string().max(200).default(""),
  cursor: z.string().max(200).optional(),
});

function notionError(error: unknown) {
  const status = notionErrorStatus(error);

  if (status === 401) {
    return apiError(
      "NOTION_UNAUTHORIZED",
      "Le jeton Notion est invalide ou expiré.",
      503,
    );
  }
  if (status === 403 || status === 404) {
    return apiError(
      "NOTION_PAGE_NOT_SHARED",
      "Cette page n’est pas partagée avec l’intégration Notion.",
      status,
    );
  }
  if (status === 429 || status === 529) {
    return apiError(
      "NOTION_BUSY",
      "Notion est temporairement saturé après plusieurs tentatives.",
      503,
    );
  }
  if (status === 400) {
    return apiError(
      "NOTION_VALIDATION_FAILED",
      "Notion a refusé le contenu de la page.",
      400,
      false,
    );
  }

  return apiError(
    "NOTION_UNAVAILABLE",
    "Notion est temporairement indisponible.",
    502,
  );
}

export async function GET(request: NextRequest) {
  const unauthorized = await authorizeApiRequest(request);
  if (unauthorized) {
    return unauthorized;
  }

  if (!process.env.NOTION_TOKEN) {
    return apiError(
      "NOTION_NOT_CONFIGURED",
      "Notion n’est pas encore configuré. Ajoute NOTION_TOKEN côté serveur.",
      503,
    );
  }

  const parsed = searchSchema.safeParse({
    q: request.nextUrl.searchParams.get("q") ?? "",
    cursor: request.nextUrl.searchParams.get("cursor") ?? undefined,
  });
  if (!parsed.success) {
    return apiError("INVALID_SEARCH", "Recherche Notion invalide.", 400, false);
  }

  try {
    const result = await new NotionGateway().searchPages(
      parsed.data.q,
      parsed.data.cursor,
    );
    return NextResponse.json(result);
  } catch (error) {
    return notionError(error);
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await authorizeApiRequest(request, {
    requireOrigin: true,
  });
  if (unauthorized) {
    return unauthorized;
  }

  if (!process.env.NOTION_TOKEN) {
    return apiError(
      "NOTION_NOT_CONFIGURED",
      "Notion n’est pas encore configuré. Ajoute NOTION_TOKEN côté serveur.",
      503,
    );
  }

  const parsed = notionPublishSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return apiError(
      "INVALID_NOTION_REQUEST",
      "Demande de publication Notion invalide.",
      400,
      false,
    );
  }

  try {
    const gateway = new NotionGateway();
    if (parsed.data.operation === "create") {
      return NextResponse.json(
        await gateway.createChildPage(
          parsed.data.parentPageId,
          parsed.data.title,
        ),
        { status: 201 },
      );
    }

    return NextResponse.json(
      await gateway.appendBlocks(
        parsed.data.blockId,
        parsed.data.children,
      ),
    );
  } catch (error) {
    return notionError(error);
  }
}

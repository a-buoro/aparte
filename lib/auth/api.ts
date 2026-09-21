import { NextRequest, NextResponse } from "next/server";

import { hasValidOrigin } from "@/lib/auth/request";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

export async function authorizeApiRequest(
  request: NextRequest,
  options: { requireOrigin?: boolean } = {},
) {
  const authenticated = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!authenticated) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Session requise." },
      { status: 401 },
    );
  }

  if (options.requireOrigin && !hasValidOrigin(request)) {
    return NextResponse.json(
      { code: "INVALID_ORIGIN", message: "Origine de la requête refusée." },
      { status: 403 },
    );
  }

  return null;
}

export function apiError(
  code: string,
  message: string,
  status: number,
  retryable = true,
) {
  return NextResponse.json(
    { code, message, retryable },
    { status },
  );
}

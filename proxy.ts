import { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

const PUBLIC_PATHS = new Set([
  "/connexion",
  "/api/auth/login",
  // La route valide la session pour les jetons navigateur ; le callback signé
  // de Vercel Blob ne transporte pas le cookie utilisateur.
  "/api/blob/upload",
  // Vercel Cron n’envoie pas le cookie de session. La route exige CRON_SECRET.
  "/api/cron/cleanup-blobs",
]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const authenticated = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (pathname === "/connexion" && authenticated) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  if (!authenticated) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { code: "UNAUTHORIZED", message: "Session requise." },
        { status: 401 },
      );
    }

    const loginUrl = new URL("/connexion", request.url);
    loginUrl.searchParams.set("retour", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

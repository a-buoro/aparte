import { NextResponse } from "next/server";

import { hasValidOrigin } from "@/lib/auth/request";
import { SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { code: "INVALID_ORIGIN", message: "Origine de la requête refusée." },
      { status: 403 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });

  return response;
}

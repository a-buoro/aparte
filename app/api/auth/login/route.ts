import { NextResponse } from "next/server";
import { z } from "zod";

import {
  clearLoginFailures,
  loginAttemptStatus,
  recordLoginFailure,
} from "@/lib/auth/rate-limit";
import {
  hasValidOrigin,
  passwordMatches,
  requestKey,
} from "@/lib/auth/request";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
} from "@/lib/auth/session";

const credentialsSchema = z.object({
  password: z.string().min(1).max(256),
});

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { code: "INVALID_ORIGIN", message: "Origine de la requête refusée." },
      { status: 403 },
    );
  }

  const key = requestKey(request);
  const attempt = loginAttemptStatus(key);

  if (attempt.blocked) {
    return NextResponse.json(
      {
        code: "TOO_MANY_ATTEMPTS",
        message: "Trop de tentatives. Réessaie dans quelques minutes.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(attempt.retryAfterSeconds) },
      },
    );
  }

  if (attempt.delayMs > 0) {
    await wait(attempt.delayMs);
  }

  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success || !passwordMatches(parsed.data.password)) {
    recordLoginFailure(key);
    return NextResponse.json(
      {
        code: "INVALID_CREDENTIALS",
        message: "Mot de passe incorrect.",
      },
      { status: 401 },
    );
  }

  clearLoginFailures(key);
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SESSION_COOKIE,
    value: await createSessionToken(),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });

  return response;
}

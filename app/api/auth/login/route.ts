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
  publicRequestOrigin,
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

function isBrowserForm(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  return (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  );
}

async function readCredentials(request: Request, browserForm: boolean) {
  if (browserForm) {
    const formData = await request.formData();
    return credentialsSchema.safeParse({
      password: formData.get("password"),
    });
  }

  return credentialsSchema.safeParse(await request.json().catch(() => null));
}

function loginError(
  request: Request,
  browserForm: boolean,
  options: {
    code: string;
    message: string;
    status: number;
    fallback: string;
    retryAfterSeconds?: number;
  },
) {
  const headers = options.retryAfterSeconds
    ? { "Retry-After": String(options.retryAfterSeconds) }
    : undefined;

  if (browserForm) {
    const redirectUrl = new URL("/connexion", publicRequestOrigin(request));
    redirectUrl.searchParams.set("erreur", options.fallback);
    return NextResponse.redirect(redirectUrl, {
      status: 303,
      headers,
    });
  }

  return NextResponse.json(
    { code: options.code, message: options.message },
    { status: options.status, headers },
  );
}

export async function POST(request: Request) {
  const browserForm = isBrowserForm(request);

  if (!hasValidOrigin(request)) {
    return loginError(request, browserForm, {
      code: "INVALID_ORIGIN",
      message: "Origine de la requête refusée.",
      status: 403,
      fallback: "origine",
    });
  }

  const key = requestKey(request);
  const attempt = loginAttemptStatus(key);

  if (attempt.blocked) {
    return loginError(request, browserForm, {
      code: "TOO_MANY_ATTEMPTS",
      message: "Trop de tentatives. Réessaie dans quelques minutes.",
      status: 429,
      fallback: "limite",
      retryAfterSeconds: attempt.retryAfterSeconds,
    });
  }

  if (attempt.delayMs > 0) {
    await wait(attempt.delayMs);
  }

  const parsed = await readCredentials(request, browserForm);

  if (!parsed.success || !passwordMatches(parsed.data.password)) {
    recordLoginFailure(key);
    return loginError(request, browserForm, {
      code: "INVALID_CREDENTIALS",
      message: "Mot de passe incorrect.",
      status: 401,
      fallback: "identifiants",
    });
  }

  clearLoginFailures(key);
  const response = browserForm
    ? NextResponse.redirect(new URL("/", publicRequestOrigin(request)), 303)
    : NextResponse.json({ ok: true });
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

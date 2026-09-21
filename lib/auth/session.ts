import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "entretien_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;

type SessionPayload = {
  authenticated: true;
};

function getSecret() {
  const value = process.env.SESSION_SECRET;

  if (!value || value.length < 32) {
    throw new Error(
      "SESSION_SECRET doit contenir au moins 32 caractères.",
    );
  }

  return new TextEncoder().encode(value);
}

export async function createSessionToken() {
  return new SignJWT({ authenticated: true } satisfies SessionPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .setSubject("single-user")
    .sign(getSecret());
}

export async function verifySessionToken(token?: string) {
  if (!token) {
    return false;
  }

  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: ["HS256"],
      subject: "single-user",
    });

    return payload.authenticated === true;
  } catch {
    return false;
  }
}

import { SignJWT } from "jose";
import { beforeEach, describe, expect, it } from "vitest";

import { createSessionToken, verifySessionToken } from "@/lib/auth/session";

const secret = "test-secret-with-at-least-thirty-two-characters";

describe("cookie de session", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = secret;
  });

  it("accepte un jeton signé par l’application", async () => {
    expect(await verifySessionToken(await createSessionToken())).toBe(true);
  });

  it("refuse un jeton altéré", async () => {
    const token = await createSessionToken();
    const parts = token.split(".");
    parts[2] = `${parts[2].startsWith("a") ? "b" : "a"}${parts[2].slice(1)}`;
    const altered = parts.join(".");
    expect(await verifySessionToken(altered)).toBe(false);
  });

  it("refuse un jeton expiré", async () => {
    const expired = await new SignJWT({ authenticated: true })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("single-user")
      .setIssuedAt(1)
      .setExpirationTime(2)
      .sign(new TextEncoder().encode(secret));

    expect(await verifySessionToken(expired)).toBe(false);
  });
});

import { timingSafeEqual } from "node:crypto";

export function requestKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

export function hasValidOrigin(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return process.env.NODE_ENV !== "production";
  }

  return origin === new URL(request.url).origin;
}

export function passwordMatches(candidate: string) {
  const expected = process.env.APP_PASSWORD;

  if (!expected) {
    throw new Error("APP_PASSWORD n’est pas configuré.");
  }

  const actualBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);

  if (actualBuffer.length !== expectedBuffer.length) {
    timingSafeEqual(expectedBuffer, Buffer.alloc(expectedBuffer.length));
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}

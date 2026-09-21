import { timingSafeEqual } from "node:crypto";

export function cronAuthorized(
  authorization: string | null,
  secret: string | undefined,
) {
  if (!secret || !authorization) {
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);

  if (actual.length !== expected.length) {
    timingSafeEqual(expected, Buffer.alloc(expected.length));
    return false;
  }

  return timingSafeEqual(actual, expected);
}

import { beforeEach, describe, expect, it } from "vitest";

import {
  clearLoginFailures,
  loginAttemptStatus,
  recordLoginFailure,
  resetLoginAttemptsForTests,
} from "@/lib/auth/rate-limit";

describe("protection contre les tentatives répétées", () => {
  beforeEach(() => resetLoginAttemptsForTests());

  it("augmente progressivement le délai", () => {
    recordLoginFailure("client", 1_000);
    expect(loginAttemptStatus("client", 1_001).delayMs).toBe(350);

    recordLoginFailure("client", 1_002);
    expect(loginAttemptStatus("client", 1_003).delayMs).toBe(700);
  });

  it("bloque après huit échecs et se réinitialise au succès", () => {
    for (let count = 0; count < 8; count += 1) {
      recordLoginFailure("client", 1_000 + count);
    }

    expect(loginAttemptStatus("client", 2_000).blocked).toBe(true);
    clearLoginFailures("client");
    expect(loginAttemptStatus("client", 2_001)).toMatchObject({
      blocked: false,
      delayMs: 0,
    });
  });
});

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const BASE_DELAY_MS = 350;
const MAX_DELAY_MS = 4_000;

type Attempt = {
  failures: number;
  firstFailureAt: number;
  lastFailureAt: number;
};

const attempts = new Map<string, Attempt>();

function activeAttempt(key: string, now: number) {
  const current = attempts.get(key);

  if (!current || now - current.firstFailureAt >= WINDOW_MS) {
    attempts.delete(key);
    return undefined;
  }

  return current;
}

export function loginAttemptStatus(key: string, now = Date.now()) {
  const current = activeAttempt(key, now);
  const failures = current?.failures ?? 0;

  return {
    blocked: failures >= MAX_FAILURES,
    delayMs:
      failures === 0
        ? 0
        : Math.min(BASE_DELAY_MS * 2 ** (failures - 1), MAX_DELAY_MS),
    retryAfterSeconds: current
      ? Math.max(1, Math.ceil((current.firstFailureAt + WINDOW_MS - now) / 1000))
      : 0,
  };
}

export function recordLoginFailure(key: string, now = Date.now()) {
  const current = activeAttempt(key, now);

  attempts.set(key, {
    failures: (current?.failures ?? 0) + 1,
    firstFailureAt: current?.firstFailureAt ?? now,
    lastFailureAt: now,
  });
}

export function clearLoginFailures(key: string) {
  attempts.delete(key);
}

export function resetLoginAttemptsForTests() {
  attempts.clear();
}

import { describe, expect, it } from "vitest";

import { retryHint, stepErrorCopy } from "@/features/transcription/step-errors";

describe("erreurs françaises par étape", () => {
  it("propose une reprise sans réenregistrement", () => {
    for (const copy of Object.values(stepErrorCopy)) {
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.action.toLowerCase()).not.toContain("réenregistrer");
      expect(copy.action.toLowerCase()).not.toContain("anthropic");
    }

    expect(retryHint(true)).toContain("sans réenregistrer");
    expect(retryHint(true).toLowerCase()).not.toContain("anthropic");
  });
});

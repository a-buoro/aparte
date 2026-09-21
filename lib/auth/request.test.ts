import { describe, expect, it } from "vitest";

import { hasValidOrigin } from "@/lib/auth/request";

describe("validation d’origine", () => {
  it("accepte l’hôte public même si l’URL interne diffère", () => {
    const request = new Request("http://localhost:43127/api/auth/login", {
      headers: {
        host: "127.0.0.1:43127",
        origin: "http://127.0.0.1:43127",
      },
    });

    expect(hasValidOrigin(request)).toBe(true);
  });

  it("respecte les en-têtes du proxy Vercel", () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        origin: "https://aparte.example",
        "x-forwarded-host": "aparte.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(hasValidOrigin(request)).toBe(true);
  });

  it("refuse une origine tierce", () => {
    const request = new Request("https://aparte.example/api/auth/login", {
      headers: {
        origin: "https://example.invalid",
      },
    });

    expect(hasValidOrigin(request)).toBe(false);
  });
});

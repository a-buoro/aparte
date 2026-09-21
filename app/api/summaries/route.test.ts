import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const summarizeMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/summaries/mistral", () => ({
  MistralSummaryProvider: class {
    summarize = summarizeMock;
  },
}));

import { maxDuration, POST } from "@/app/api/summaries/route";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { SummaryTimeoutError } from "@/lib/summaries/provider";

const origin = "https://aparte.example";
const requestBody = {
  languagePreference: "auto",
  detectedLanguage: "fr",
  interviewee: "Camille",
  context: "Recherche produit",
  utterances: [
    {
      role: "Interviewer",
      text: "Quel est votre principal besoin ?",
      start_ms: 0,
    },
    {
      role: "Interviewé",
      text: "Je veux gagner du temps.",
      start_ms: 1_000,
    },
  ],
};

async function request(body: unknown, authenticated = true) {
  const headers = new Headers({
    "content-type": "application/json",
    origin,
  });
  if (authenticated) {
    headers.set(
      "cookie",
      `${SESSION_COOKIE}=${await createSessionToken()}`,
    );
  }

  return new NextRequest(`${origin}/api/summaries`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("route de résumé", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET =
      "test-secret-with-at-least-thirty-two-characters";
    process.env.MISTRAL_API_KEY = "mistral-test-key";
    vi.clearAllMocks();
  });

  it("fixe la durée Vercel Hobby à 300 secondes", () => {
    expect(maxDuration).toBe(300);
  });

  it("exige une session", async () => {
    const response = await POST(await request(requestBody, false));
    expect(response.status).toBe(401);
    expect(summarizeMock).not.toHaveBeenCalled();
  });

  it("refuse une transcription vide", async () => {
    const response = await POST(
      await request({ ...requestBody, utterances: [] }),
    );
    expect(response.status).toBe(400);
    expect(summarizeMock).not.toHaveBeenCalled();
  });

  it("retourne le résumé structuré", async () => {
    const summary = {
      title: "Entretien produit",
      language: "fr",
      context_summary: "Échange sur les besoins.",
      questions: [],
      key_points: ["Gagner du temps"],
      action_items: [],
    };
    summarizeMock.mockResolvedValue(summary);

    const response = await POST(await request(requestBody));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(summary);
    expect(summarizeMock).toHaveBeenCalledWith(requestBody);
  });

  it("retourne une erreur de délai claire et rejouable", async () => {
    summarizeMock.mockRejectedValue(new SummaryTimeoutError());
    const response = await POST(await request(requestBody));

    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toMatchObject({
      code: "SUMMARY_TIMEOUT",
      retryable: true,
    });
  });
});

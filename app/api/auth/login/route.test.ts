import { beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/auth/login/route";
import { resetLoginAttemptsForTests } from "@/lib/auth/rate-limit";

describe("route de connexion sans JavaScript", () => {
  beforeEach(() => {
    process.env.APP_PASSWORD = "aparte-demo";
    process.env.SESSION_SECRET =
      "test-secret-with-at-least-thirty-two-characters";
    resetLoginAttemptsForTests();
  });

  it("accepte un formulaire POST et redirige sans exposer le mot de passe", async () => {
    const response = await POST(
      new Request("http://localhost:43127/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          host: "127.0.0.1:43127",
          origin: "http://127.0.0.1:43127",
        },
        body: new URLSearchParams({ password: "aparte-demo" }),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://127.0.0.1:43127/");
    expect(response.headers.get("location")).not.toContain("aparte-demo");
    expect(response.headers.get("set-cookie")).toContain("entretien_session=");
  });

  it("renvoie un formulaire invalide vers une erreur générique", async () => {
    const response = await POST(
      new Request("http://localhost:43127/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          host: "127.0.0.1:43127",
          origin: "http://127.0.0.1:43127",
        },
        body: new URLSearchParams({ password: "incorrect" }),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      "http://127.0.0.1:43127/connexion?erreur=identifiants",
    );
    expect(response.headers.get("location")).not.toContain("incorrect");
  });
});

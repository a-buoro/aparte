"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, LoaderCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ initialError = "" }: { initialError?: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setError(result.message ?? "Connexion impossible.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Le service est inaccessible. Vérifie ta connexion.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      action="/api/auth/login"
      className="space-y-5"
      method="post"
      onSubmit={handleSubmit}
    >
      <div className="space-y-2">
        <Label htmlFor="password">Mot de passe de l’équipe</Label>
        <div className="relative">
          <KeyRound
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            autoComplete="current-password"
            autoFocus
            className="h-12 pl-10"
            id="password"
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Saisir le mot de passe"
            required
            type="password"
            value={password}
          />
        </div>
      </div>

      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Button
        className="h-12 w-full rounded-xl text-base"
        disabled={pending}
        type="submit"
      >
        {pending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <ArrowRight aria-hidden="true" />
        )}
        {pending ? "Vérification…" : "Ouvrir l’espace"}
      </Button>
    </form>
  );
}

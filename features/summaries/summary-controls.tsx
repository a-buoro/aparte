import { LoaderCircle, Sparkles } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { SummaryLanguagePreference } from "@/lib/summaries/schema";

export function SummaryControls({
  preference,
  onPreferenceChange,
  onGenerate,
  busy,
  retry,
  disabled,
}: {
  preference: SummaryLanguagePreference;
  onPreferenceChange: (value: SummaryLanguagePreference) => void;
  onGenerate: () => void;
  busy: boolean;
  retry?: boolean;
  disabled?: boolean;
}) {
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
      <Alert className="border-primary/20 bg-primary/5">
        <Sparkles />
        <AlertTitle>Résumé structuré Mistral AI</AlertTitle>
        <AlertDescription>
          Le résumé reste fidèle à la transcription : aucune action, personne
          ou échéance ne doit être inventée.
        </AlertDescription>
      </Alert>

      <div className="space-y-2">
        <Label htmlFor="summary-language">Langue du résumé</Label>
        <select
          className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
          disabled={busy || disabled}
          id="summary-language"
          onChange={(event) =>
            onPreferenceChange(
              event.target.value as SummaryLanguagePreference,
            )
          }
          value={preference}
        >
          <option value="auto">Auto — langue de l’entretien</option>
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </div>

      <Button
        className="h-12 w-full rounded-xl text-base"
        disabled={busy || disabled}
        onClick={onGenerate}
      >
        {busy ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <Sparkles aria-hidden="true" />
        )}
        {busy
          ? "Mistral structure le résumé…"
          : disabled
            ? "Résumé indisponible"
          : retry
            ? "Réessayer uniquement le résumé"
            : "Générer le résumé"}
      </Button>
      {busy ? (
        <p className="text-center text-xs leading-5 text-muted-foreground">
          Une longue transcription peut nécessiter plusieurs passes. Garde
          l’app ouverte jusqu’au résultat.
        </p>
      ) : null}
    </section>
  );
}

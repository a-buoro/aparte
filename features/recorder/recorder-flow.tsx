"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CircleStop,
  FileAudio,
  LockKeyhole,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NotionPagePicker } from "@/features/notion/page-picker";
import { useRecorder } from "@/features/recorder/use-recorder";
import {
  formatDuration,
  formatFileSize,
} from "@/features/recorder/recorder-utils";
import { discardInterview } from "@/features/recorder/discard-interview";
import type { NotionPageChoice } from "@/lib/notion/types";

function FlowSteps({ active }: { active: 1 | 2 | 3 }) {
  return (
    <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Étapes">
      {["Préparer", "Enregistrer", "Vérifier"].map((label, index) => {
        const step = (index + 1) as 1 | 2 | 3;
        const selected = step === active;
        const complete = step < active;
        return (
          <li className="space-y-2" key={label}>
            <div
              className={`h-1.5 rounded-full ${
                selected || complete ? "bg-primary" : "bg-border"
              }`}
            />
            <span
              aria-current={selected ? "step" : undefined}
              className={`text-xs font-medium ${
                selected ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {step}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function RecorderFlow() {
  const router = useRouter();
  const recorder = useRecorder();
  const [intervieweeName, setIntervieweeName] = useState("");
  const [topic, setTopic] = useState("");
  const [notionParent, setNotionParent] = useState<NotionPageChoice>();
  const [consent, setConsent] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const audioUrl = useMemo(
    () => (recorder.result ? URL.createObjectURL(recorder.result.blob) : ""),
    [recorder.result],
  );

  useEffect(
    () => () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    },
    [audioUrl],
  );

  async function begin() {
    if (!consent || !notionParent) {
      return;
    }

    await recorder.startRecording({
      consent: true,
      intervieweeName: intervieweeName.trim() || undefined,
      topic: topic.trim() || undefined,
      notionParentPageId: notionParent.id,
      notionParentPageTitle: notionParent.title,
    });
  }

  const chooseNotionParent = useCallback((page: NotionPageChoice) => {
    setNotionParent(page);
  }, []);

  async function restart() {
    if (!recorder.result) {
      recorder.reset();
      return;
    }

    const confirmed = window.confirm(
      "Supprimer définitivement cet audio local et recommencer ?",
    );
    if (!confirmed) {
      return;
    }

    setDeleting(true);
    try {
      await discardInterview(recorder.result.recording.localId);
      recorder.reset();
    } finally {
      setDeleting(false);
    }
  }

  const activeStep =
    recorder.phase === "preparing" ||
    recorder.phase === "requesting" ||
    recorder.phase === "error"
      ? 1
      : recorder.phase === "review"
        ? 3
        : 2;

  return (
    <div>
      <FlowSteps active={activeStep} />

      {(recorder.phase === "preparing" ||
        recorder.phase === "requesting" ||
        recorder.phase === "error") && (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="rounded-3xl py-6">
            <CardHeader className="px-6">
              <Badge className="mb-2 w-fit" variant="secondary">
                Préparation
              </Badge>
              <CardTitle className="text-2xl tracking-tight">
                Quelques repères avant de lancer
              </CardTitle>
              <CardDescription className="text-base leading-6">
                Le nom et le sujet restent sur cet appareil jusqu’à la
                publication dans Notion.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 px-6">
              <div className="space-y-2">
                <Label htmlFor="interviewee">Personne interviewée</Label>
                <Input
                  className="h-11"
                  id="interviewee"
                  onChange={(event) => setIntervieweeName(event.target.value)}
                  placeholder="Ex. Camille — facultatif"
                  value={intervieweeName}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="topic">Sujet ou contexte</Label>
                <Textarea
                  id="topic"
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="Objectif de l’entretien, rôle, questions clés…"
                  rows={4}
                  value={topic}
                />
              </div>

              <NotionPagePicker
                onChange={chooseNotionParent}
                value={notionParent}
              />

              <div className="rounded-2xl border bg-muted/40 p-4">
                <label
                  className="flex cursor-pointer items-start gap-3"
                  htmlFor="consent"
                >
                  <Checkbox
                    checked={consent}
                    className="mt-1"
                    id="consent"
                    onCheckedChange={(checked) => setConsent(checked === true)}
                  />
                  <span className="text-sm leading-6">
                    J&apos;ai informé l&apos;interviewé que l&apos;entretien est
                    enregistré, transcrit et résumé par des outils automatisés,
                    et il/elle a donné son accord.
                  </span>
                </label>
              </div>

              {recorder.error ? (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Enregistrement indisponible</AlertTitle>
                  <AlertDescription>{recorder.error}</AlertDescription>
                </Alert>
              ) : null}

              <Button
                className="h-12 w-full rounded-xl text-base"
                disabled={
                  !consent || !notionParent || recorder.phase === "requesting"
                }
                onClick={begin}
              >
                <Mic aria-hidden="true" />
                {recorder.phase === "requesting"
                  ? "Demande d’accès au micro…"
                  : "Commencer l’enregistrement"}
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Alert className="rounded-2xl border-primary/20 bg-primary/5 p-4">
              <ShieldCheck className="text-primary" />
              <AlertTitle>Consentement et prestataires</AlertTitle>
              <AlertDescription className="leading-6">
                L&apos;audio et la transcription sont traités par des
                prestataires tiers : Vercel (hébergement temporaire de
                l&apos;audio), AssemblyAI (transcription), Mistral AI (résumé)
                et Notion (stockage du résultat). L&apos;audio est supprimé des
                serveurs après transcription. Certains de ces prestataires sont
                situés hors de l&apos;Union européenne.
              </AlertDescription>
            </Alert>
            <div className="rounded-2xl border bg-card p-5">
              <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <LockKeyhole aria-hidden="true" className="size-5" />
              </div>
              <h2 className="font-semibold">Stockage local résilient</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Une tranche audio est sauvegardée environ toutes les 10
                secondes. Elle est supprimée après la publication Notion, ou
                tout de suite si tu choisis de l’effacer.
              </p>
            </div>
          </div>
        </div>
      )}

      {(recorder.phase === "recording" ||
        recorder.phase === "paused" ||
        recorder.phase === "stopping") && (
        <div className="mx-auto max-w-2xl">
          <Alert className="mb-5 rounded-2xl border-amber-300 bg-amber-50 p-4 text-amber-950">
            <Smartphone />
            <AlertTitle>Garde l’écran allumé et l’app au premier plan</AlertTitle>
            <AlertDescription className="text-amber-900/80">
              {recorder.wakeLockActive
                ? "Le verrouillage automatique de l’écran est suspendu."
                : "Le verrouillage automatique n’est pas garanti : surveille l’écran."}
            </AlertDescription>
          </Alert>

          {recorder.warning ? (
            <Alert className="mb-5 rounded-2xl p-4">
              <AlertTriangle />
              <AlertTitle>Vérification recommandée</AlertTitle>
              <AlertDescription>{recorder.warning}</AlertDescription>
            </Alert>
          ) : null}

          <Card className="rounded-[2rem] py-8 text-center shadow-[0_30px_80px_-50px_rgba(23,63,95,0.6)]">
            <CardContent className="px-6">
              <div className="mb-6 flex justify-center">
                <span
                  className={`relative flex size-24 items-center justify-center rounded-full ${
                    recorder.phase === "paused"
                      ? "bg-muted text-muted-foreground"
                      : "bg-accent text-accent-foreground"
                  }`}
                >
                  {recorder.phase === "recording" ? (
                    <span className="absolute inset-0 animate-ping rounded-full bg-accent/25" />
                  ) : null}
                  <Mic aria-hidden="true" className="relative size-9" />
                </span>
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                {recorder.phase === "paused"
                  ? "En pause"
                  : recorder.phase === "stopping"
                    ? "Sauvegarde en cours"
                    : "Enregistrement en cours"}
              </p>
              <p className="mt-3 font-mono text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">
                {formatDuration(recorder.durationMs)}
              </p>

              <div
                aria-label={`Niveau du micro ${Math.round(recorder.level * 100)} %`}
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={Math.round(recorder.level * 100)}
                className="mx-auto mt-8 flex h-16 max-w-md items-end justify-center gap-1.5"
                role="meter"
              >
                {Array.from({ length: 24 }, (_, index) => {
                  const threshold = index / 24;
                  const active = recorder.level >= threshold;
                  const height = 18 + Math.sin((index / 23) * Math.PI) * 46;
                  return (
                    <span
                      className={`w-1.5 rounded-full transition-colors ${
                        active ? "bg-accent" : "bg-border"
                      }`}
                      key={index}
                      style={{ height }}
                    />
                  );
                })}
              </div>

              <div className="mt-9 grid grid-cols-2 gap-3">
                {recorder.phase === "paused" ? (
                  <Button
                    className="h-12 rounded-xl"
                    onClick={recorder.resumeRecording}
                    variant="secondary"
                  >
                    <Play aria-hidden="true" />
                    Reprendre
                  </Button>
                ) : (
                  <Button
                    className="h-12 rounded-xl"
                    disabled={recorder.phase === "stopping"}
                    onClick={recorder.pauseRecording}
                    variant="secondary"
                  >
                    <Pause aria-hidden="true" />
                    Pause
                  </Button>
                )}
                <Button
                  className="h-12 rounded-xl"
                  disabled={recorder.phase === "stopping"}
                  onClick={recorder.stopRecording}
                >
                  <CircleStop aria-hidden="true" />
                  Terminer
                </Button>
              </div>
              <p className="mt-5 text-xs text-muted-foreground">
                Sauvegarde locale par tranches • aucun envoi avant validation
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {recorder.phase === "review" && recorder.result ? (
        <div className="mx-auto max-w-2xl">
          <Card className="rounded-3xl py-6">
            <CardHeader className="px-6">
              <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <FileAudio aria-hidden="true" className="size-6" />
              </div>
              <CardTitle className="text-2xl">Ton audio est conservé</CardTitle>
              <CardDescription className="text-base">
                Écoute le début, le milieu et la fin avant de quitter cet écran.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 px-6">
              <audio
                aria-label="Lecture de l’entretien enregistré"
                className="w-full"
                controls
                preload="metadata"
                src={audioUrl}
              >
                Ton navigateur ne peut pas lire cet audio.
              </audio>

              <dl className="grid grid-cols-3 gap-3 rounded-2xl bg-muted/60 p-4 text-center">
                <div>
                  <dt className="text-xs text-muted-foreground">Durée</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold">
                    {formatDuration(recorder.result.recording.durationMs)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Taille</dt>
                  <dd className="mt-1 text-sm font-semibold">
                    {formatFileSize(recorder.result.recording.sizeBytes)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Tranches</dt>
                  <dd className="mt-1 text-sm font-semibold">
                    {recorder.result.chunkCount}
                  </dd>
                </div>
              </dl>

              <Alert className="rounded-2xl">
                <ShieldCheck />
                <AlertTitle>Prêt pour l’envoi direct</AlertTitle>
                <AlertDescription>
                  L’audio reste dans IndexedDB et sera envoyé directement vers
                  Vercel Blob à l’étape suivante.
                </AlertDescription>
              </Alert>

              <Button
                className="h-12 w-full rounded-xl text-base"
                onClick={() =>
                  router.push(
                    `/entretiens/${recorder.result?.recording.localId}`,
                  )
                }
              >
                Continuer vers l’envoi
              </Button>
              <Button
                className="h-11 w-full rounded-xl"
                disabled={deleting}
                onClick={restart}
                variant="ghost"
              >
                <Trash2 aria-hidden="true" />
                {deleting ? "Suppression…" : "Supprimer et recommencer"}
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {recorder.phase === "error" ? (
        <div className="mt-4 flex justify-center">
          <Button onClick={recorder.reset} variant="outline">
            <RotateCcw aria-hidden="true" />
            Revenir à la préparation
          </Button>
        </div>
      ) : null}
    </div>
  );
}

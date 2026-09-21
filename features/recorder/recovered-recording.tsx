"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FileAudio2,
  FileSearch,
  LoaderCircle,
  NotebookTabs,
  PartyPopper,
  RotateCw,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { discardInterview } from "@/features/recorder/discard-interview";
import {
  finalizeRecording,
  getRecordingJob,
  getRecoveredRecording,
  updateRecordingNotionParent,
} from "@/lib/indexed-db/recordings";
import type {
  RecordingJob,
  RecoveredRecording,
} from "@/lib/indexed-db/types";
import {
  retryHint,
  stepErrorCopy,
} from "@/features/transcription/step-errors";
import {
  formatDuration,
  formatFileSize,
} from "@/features/recorder/recorder-utils";
import { ProcessingStepper } from "@/features/transcription/processing-stepper";
import { TranscriptPreview } from "@/features/transcription/transcript-preview";
import { useTranscriptionJob } from "@/features/transcription/use-transcription-job";
import { SummaryControls } from "@/features/summaries/summary-controls";
import { SummaryPreview } from "@/features/summaries/summary-preview";
import { useSummaryJob } from "@/features/summaries/use-summary-job";
import { NotionPagePicker } from "@/features/notion/page-picker";
import { useNotionPublication } from "@/features/notion/use-notion-publication";
import type { NotionPageChoice } from "@/lib/notion/types";
import { cn } from "@/lib/utils";

export function RecoveredRecordingView({ localId }: { localId: string }) {
  const router = useRouter();
  const transcription = useTranscriptionJob(localId);
  const [recovered, setRecovered] = useState<RecoveredRecording>();
  const [receipt, setReceipt] = useState<RecordingJob>();
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");
  const [notionParent, setNotionParent] = useState<NotionPageChoice>();
  const summary = useSummaryJob({
    localId,
    job: transcription.job,
    recording: recovered?.recording,
    onJobChange: transcription.refresh,
  });
  const notion = useNotionPublication({
    localId,
    job: transcription.job,
    recording: recovered?.recording,
    onJobChange: transcription.refresh,
  });

  useEffect(() => {
    let url = "";
    let cancelled = false;

    async function load() {
      try {
        let value = await getRecoveredRecording(localId);
        if (!value) {
          const published = await getRecordingJob(localId);
          if (!cancelled && published?.stage === "done") {
            setReceipt(published);
            return;
          }
          throw new Error("Cet enregistrement local n’existe plus.");
        }
        if (value.chunkCount === 0) {
          throw new Error(
            "Aucune tranche audio n’avait encore été reçue avant l’interruption.",
          );
        }

        const interrupted = value.recording.status !== "recorded";
        if (interrupted) {
          await finalizeRecording(localId, value.recording.durationMs);
          value = (await getRecoveredRecording(localId)) ?? value;
        }

        if (!cancelled) {
          url = URL.createObjectURL(value.blob);
          setWasInterrupted(interrupted);
          setRecovered(value);
          setAudioUrl(url);
          if (
            value.recording.notionParentPageId &&
            value.recording.notionParentPageTitle
          ) {
            setNotionParent({
              id: value.recording.notionParentPageId,
              title: value.recording.notionParentPageTitle,
            });
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Impossible de récupérer l’audio.",
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [localId]);

  async function remove() {
    if (
      !window.confirm(
        "Supprimer définitivement cet entretien sur cet appareil ? L’audio, la transcription et le résumé locaux seront effacés.",
      )
    ) {
      return;
    }

    const { remoteCleanupFailed } = await discardInterview(localId);
    router.push(remoteCleanupFailed ? "/?nettoyage=differe" : "/");
  }

  const chooseNotionParent = useCallback(
    async (page: NotionPageChoice) => {
      const recording = await updateRecordingNotionParent(localId, page);
      setNotionParent(page);
      setRecovered((current) =>
        current ? { ...current, recording } : current,
      );
    },
    [localId],
  );

  if (error) {
    return (
      <div className="space-y-5">
        <Alert variant="destructive" className="rounded-2xl p-4">
          <AlertTriangle />
          <AlertTitle>Récupération impossible</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Link
          className={cn(buttonVariants({ variant: "outline" }), "w-fit")}
          href="/"
        >
          <ArrowLeft aria-hidden="true" />
          Revenir à l’accueil
        </Link>
      </div>
    );
  }

  if ((!recovered && !receipt) || (transcription.loading && !receipt)) {
    return (
      <div className="flex items-center gap-2 py-12 text-muted-foreground">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        Reconstruction des tranches audio…
      </div>
    );
  }

  const job = transcription.job ?? receipt;
  if (!job) {
    return (
      <Alert variant="destructive" className="rounded-2xl p-4">
        <AlertTriangle />
        <AlertTitle>Traitement local introuvable</AlertTitle>
        <AlertDescription>
          L’audio existe encore, mais son état de traitement est absent.
        </AlertDescription>
      </Alert>
    );
  }

  if (job.stage === "done") {
    const notionUrl =
      job.notionPageUrl ||
      (job.notionPageId
        ? `https://www.notion.so/${job.notionPageId.replaceAll("-", "")}`
        : undefined);

    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <ProcessingStepper stage="done" uploadProgress={100} />
        <Card className="rounded-3xl py-8 text-center">
          <CardContent className="space-y-5 px-6">
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <PartyPopper aria-hidden="true" className="size-8" />
            </span>
            <div>
              <CardTitle className="text-2xl">Publié dans Notion</CardTitle>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                La sous-page contient le résumé, les actions et la
                transcription complète. L’audio, la transcription et le résumé
                ont été retirés de cet appareil.
              </p>
            </div>
            {notionUrl ? (
              <a
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 w-full rounded-xl",
                )}
                href={notionUrl}
                rel="noreferrer"
                target="_blank"
              >
                Ouvrir la page Notion
                <ExternalLink aria-hidden="true" />
              </a>
            ) : null}
            <Link
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-12 w-full rounded-xl",
              )}
              href="/entretiens/nouveau"
            >
              Nouvel entretien
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!recovered) {
    return (
      <Alert variant="destructive" className="rounded-2xl p-4">
        <AlertTriangle />
        <AlertTitle>Récupération impossible</AlertTitle>
        <AlertDescription>
          Cet enregistrement local n’existe plus.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      {wasInterrupted ? (
        <Alert className="mb-5 rounded-2xl border-amber-300 bg-amber-50 p-4 text-amber-950">
          <AlertTriangle />
          <AlertTitle>Enregistrement interrompu</AlertTitle>
          <AlertDescription className="text-amber-900/80">
            Le navigateur a été fermé avant la fin. Les tranches reçues ont été
            récupérées ; vérifie attentivement la fin de l’audio.
          </AlertDescription>
        </Alert>
      ) : null}

      <ProcessingStepper
        stage={job.stage}
        uploadProgress={transcription.uploadProgress}
      />

      <Card className="rounded-3xl py-6">
        <CardHeader className="px-6">
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FileAudio2 aria-hidden="true" className="size-6" />
          </div>
          <CardTitle className="text-2xl">
            {recovered.recording.intervieweeName ||
              recovered.recording.topic ||
              "Entretien récupéré"}
          </CardTitle>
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
                {formatDuration(recovered.recording.durationMs)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Taille</dt>
              <dd className="mt-1 text-sm font-semibold">
                {formatFileSize(recovered.recording.sizeBytes)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Tranches</dt>
              <dd className="mt-1 text-sm font-semibold">
                {recovered.chunkCount}
              </dd>
            </div>
          </dl>

          {job.stage === "recorded" ? (
            <>
              <Alert className="rounded-2xl">
                <ShieldCheck />
                <AlertTitle>Prêt pour l’envoi</AlertTitle>
                <AlertDescription>
                  L’audio sera envoyé directement depuis ce navigateur vers
                  Vercel Blob, sans traverser une fonction Next.js.
                </AlertDescription>
              </Alert>
              <Button
                className="h-12 w-full rounded-xl text-base"
                disabled={transcription.busy}
                onClick={transcription.run}
              >
                <CloudUpload aria-hidden="true" />
                Envoyer et transcrire
              </Button>
            </>
          ) : null}

          {job.stage === "uploading" && !job.error ? (
            <Alert className="rounded-2xl border-primary/20 bg-primary/5">
              {transcription.busy ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <CloudUpload />
              )}
              <AlertTitle>
                {transcription.busy
                  ? `Envoi direct — ${Math.round(transcription.uploadProgress)} %`
                  : "Envoi prêt à reprendre"}
              </AlertTitle>
              <AlertDescription>
                En cas de coupure, la reprise renvoie le fichier local complet.
                Aucune reprise multipartielle n’est conservée.
              </AlertDescription>
            </Alert>
          ) : null}

          {job.stage === "transcribing" && !job.error ? (
            <Alert className="rounded-2xl border-primary/20 bg-primary/5">
              <FileSearch
                className={transcription.busy ? "animate-pulse" : ""}
              />
              <AlertTitle>
                {transcription.busy
                  ? "AssemblyAI transcrit l’entretien"
                  : "Suivi de transcription en pause"}
              </AlertTitle>
              <AlertDescription>
                Le statut est vérifié environ toutes les 5 secondes quand
                l’app est visible. Le traitement peut prendre plusieurs
                minutes.
              </AlertDescription>
            </Alert>
          ) : null}

          {job.error ? (
            <Alert
              className="rounded-2xl"
              variant={job.error.step === "cleanup" ? "default" : "destructive"}
            >
              <AlertTriangle />
              <AlertTitle>{stepErrorCopy[job.error.step].title}</AlertTitle>
              <AlertDescription>
                {job.error.message} {retryHint(job.error.retryable)}
              </AlertDescription>
            </Alert>
          ) : null}

          {(job.stage === "uploading" || job.stage === "transcribing") &&
          !transcription.busy ? (
            <Button
              className="h-12 w-full rounded-xl"
              onClick={transcription.run}
            >
              <RotateCw aria-hidden="true" />
              {job.error
                ? stepErrorCopy[job.error.step].action
                : job.stage === "uploading"
                  ? stepErrorCopy.upload.action
                  : stepErrorCopy.transcription.action}
            </Button>
          ) : null}

          {job.stage === "reviewing" ? (
            <>
              <TranscriptPreview
                job={job}
                onSwap={transcription.swapSpeakerRoles}
              />
              {job.error?.step === "cleanup" ? (
                <Button
                  className="h-11 w-full rounded-xl"
                  disabled={transcription.busy}
                  onClick={transcription.run}
                  variant="outline"
                >
                  <RotateCw aria-hidden="true" />
                  {stepErrorCopy.cleanup.action}
                </Button>
              ) : job.cleanupPending.blob ||
                job.cleanupPending.transcript ? (
                <Alert className="rounded-2xl">
                  <LoaderCircle className="animate-spin" />
                  <AlertTitle>Suppression des copies distantes</AlertTitle>
                  <AlertDescription>
                    Le résultat local est déjà conservé. L’audio et la
                    transcription distants sont en cours d’effacement.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert className="rounded-2xl border-emerald-200 bg-emerald-50 text-emerald-950">
                  <CheckCircle2 />
                  <AlertTitle>Copies distantes supprimées</AlertTitle>
                  <AlertDescription className="text-emerald-900/80">
                    La transcription reste dans IndexedDB avec l’audio local
                    pour la suite du parcours.
                  </AlertDescription>
                </Alert>
              )}
              <SummaryControls
                busy={summary.busy}
                onGenerate={summary.run}
                onPreferenceChange={summary.setPreference}
                preference={summary.preference}
              />
            </>
          ) : null}

          {job.stage === "summarizing" ? (
            <SummaryControls
              busy={summary.busy}
              disabled={job.error?.retryable === false}
              onGenerate={summary.run}
              onPreferenceChange={summary.setPreference}
              preference={summary.preference}
              retry
            />
          ) : null}

          {job.stage === "publishing" && job.summary ? (
            <>
              <SummaryPreview summary={job.summary} />
              <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
                <Alert className="border-primary/20 bg-primary/5">
                  <NotebookTabs />
                  <AlertTitle>Dernière étape : Notion</AlertTitle>
                  <AlertDescription>
                    Une sous-page datée sera créée sous la page parente
                    sélectionnée. Une reprise réutilise toujours la même page.
                  </AlertDescription>
                </Alert>
                <NotionPagePicker
                  onChange={chooseNotionParent}
                  value={notionParent}
                />
                <Button
                  className="h-12 w-full rounded-xl text-base"
                  disabled={!notionParent || notion.busy}
                  onClick={notion.run}
                >
                  {notion.busy ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="animate-spin"
                    />
                  ) : job.error?.step === "notion" ? (
                    <RotateCw aria-hidden="true" />
                  ) : (
                    <Send aria-hidden="true" />
                  )}
                  {notion.busy
                    ? "Publication par lots…"
                    : job.error?.step === "notion"
                      ? stepErrorCopy.notion.action
                      : "Publier dans Notion"}
                </Button>
                {job.notionPageId && job.error?.step === "notion" ? (
                  <p className="text-center text-xs text-muted-foreground">
                    La page existe déjà : la reprise continue après le dernier
                    lot confirmé, sans en créer une autre.
                  </p>
                ) : null}
              </section>
            </>
          ) : null}

          <Link
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "h-11 w-full rounded-xl",
            )}
            href="/"
          >
            Revenir à l’accueil
          </Link>
          <Button
            className="h-11 w-full rounded-xl"
            onClick={remove}
            variant="ghost"
          >
            <Trash2 aria-hidden="true" />
            Supprimer définitivement
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

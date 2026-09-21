"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  FileAudio2,
  LoaderCircle,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  deleteLocalRecording,
  finalizeRecording,
  getRecoveredRecording,
} from "@/lib/indexed-db/recordings";
import type { RecoveredRecording } from "@/lib/indexed-db/types";
import {
  formatDuration,
  formatFileSize,
} from "@/features/recorder/recorder-utils";
import { cn } from "@/lib/utils";

export function RecoveredRecordingView({ localId }: { localId: string }) {
  const router = useRouter();
  const [recovered, setRecovered] = useState<RecoveredRecording>();
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let url = "";
    let cancelled = false;

    async function load() {
      try {
        let value = await getRecoveredRecording(localId);
        if (!value) {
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
        "Supprimer définitivement cet audio et toutes ses tranches locales ?",
      )
    ) {
      return;
    }

    await deleteLocalRecording(localId);
    router.push("/");
  }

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

  if (!recovered) {
    return (
      <div className="flex items-center gap-2 py-12 text-muted-foreground">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        Reconstruction des tranches audio…
      </div>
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
          <audio className="w-full" controls preload="metadata" src={audioUrl}>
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

          <Alert className="rounded-2xl">
            <ShieldCheck />
            <AlertTitle>Conservé sur cet appareil</AlertTitle>
            <AlertDescription>
              Cet audio attend le jalon 3 pour être envoyé et transcrit. Il
              restera ici tant que tu ne le supprimes pas.
            </AlertDescription>
          </Alert>

          <Link
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-12 w-full rounded-xl",
            )}
            href="/"
          >
            Conserver et revenir à l’accueil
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

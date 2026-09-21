"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  FileAudio2,
  LoaderCircle,
  Trash2,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { discardInterview } from "@/features/recorder/discard-interview";
import { listRecoverableRecordings } from "@/lib/indexed-db/recordings";
import type { Recording } from "@/lib/indexed-db/types";
import {
  formatDuration,
  formatFileSize,
} from "@/features/recorder/recorder-utils";
import { cn } from "@/lib/utils";

export function RecordingList() {
  const router = useRouter();
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setRecordings(await listRecoverableRecordings());
    } catch {
      setError(
        "Impossible de lire les enregistrements locaux dans ce navigateur.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    listRecoverableRecordings()
      .then((value) => {
        if (!cancelled) {
          setRecordings(value);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            "Impossible de lire les enregistrements locaux dans ce navigateur.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function remove(recording: Recording) {
    const confirmed = window.confirm(
      "Supprimer définitivement cet entretien sur cet appareil ? L’audio, la transcription et le résumé locaux seront effacés.",
    );
    if (!confirmed) {
      return;
    }

    const { remoteCleanupFailed } = await discardInterview(recording.localId);
    if (remoteCleanupFailed) {
      router.push("/?nettoyage=differe");
      return;
    }
    await load();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        Lecture du stockage local…
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (recordings.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed bg-card/60 px-6 py-12 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <FileAudio2 aria-hidden="true" className="size-6" />
        </div>
        <h2 className="mt-4 font-semibold">Aucun entretien en attente</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          Ton prochain enregistrement apparaîtra ici et restera récupérable
          après un rechargement.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {recordings.map((recording) => {
        const interrupted = recording.status !== "recorded";
        return (
          <Card className="rounded-2xl py-4" key={recording.localId}>
            <CardContent className="flex flex-col gap-4 px-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 flex-1 gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileAudio2 aria-hidden="true" className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">
                      {recording.intervieweeName ||
                        recording.topic ||
                        "Entretien sans titre"}
                    </p>
                    <Badge
                      variant={interrupted ? "destructive" : "secondary"}
                    >
                      {interrupted ? "Interrompu" : "À vérifier"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {new Intl.DateTimeFormat("fr-FR", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(recording.createdAt)}
                    {" · "}
                    {formatDuration(recording.durationMs)}
                    {" · "}
                    {formatFileSize(recording.sizeBytes)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  aria-label="Supprimer cet enregistrement"
                  onClick={() => remove(recording)}
                  className="size-11"
                  size="icon"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
                <Link
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-9 flex-1 sm:flex-none",
                  )}
                  href={`/entretiens/${recording.localId}`}
                >
                  Reprendre
                  <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

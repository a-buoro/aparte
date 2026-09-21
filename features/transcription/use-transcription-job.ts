"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { uploadRecording } from "@/lib/blob/client";
import {
  getRecordingJob,
  getRecoveredRecording,
  saveTranscriptionResult,
  updateRecordingJob,
} from "@/lib/indexed-db/recordings";
import type {
  RecordingJob,
  TranscriptUtterance,
} from "@/lib/indexed-db/types";
import { completedTranscriptionSchema } from "@/lib/schemas/transcription";

const POLL_INTERVAL_MS = 5_000;

class ApiFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function delay(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(resolve, milliseconds);
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timeout);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function waitUntilVisible(signal: AbortSignal) {
  if (document.visibilityState === "visible") {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    function cleanUp() {
      document.removeEventListener("visibilitychange", handleVisibility);
      signal.removeEventListener("abort", handleAbort);
    }
    function handleVisibility() {
      if (document.visibilityState === "visible") {
        cleanUp();
        resolve();
      }
    }
    function handleAbort() {
      cleanUp();
      reject(new DOMException("Aborted", "AbortError"));
    }

    document.addEventListener("visibilitychange", handleVisibility);
    signal.addEventListener("abort", handleAbort, { once: true });
  });
}

async function apiRequest<T>(
  input: RequestInfo,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(input, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    throw new ApiFailure(
      body?.code || "REQUEST_FAILED",
      body?.message || "Le service distant est temporairement indisponible.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function useTranscriptionJob(localId: string) {
  const [job, setJob] = useState<RecordingJob>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | undefined>(undefined);

  const refresh = useCallback(async () => {
    const value = await getRecordingJob(localId);
    setJob(value);
    setLoading(false);
    return value;
  }, [localId]);

  const cleanRemoteCopies = useCallback(
    async (current: RecordingJob, signal: AbortSignal) => {
      const failures: string[] = [];
      let latest = current;

      if (latest.cleanupPending.transcript && latest.transcriptId) {
        try {
          await apiRequest<void>(
            `/api/transcriptions/${encodeURIComponent(latest.transcriptId)}`,
            { method: "DELETE", signal },
          );
          latest = await updateRecordingJob(localId, {
            cleanupPending: {
              ...latest.cleanupPending,
              transcript: false,
            },
          });
          setJob(latest);
        } catch {
          failures.push("transcription");
        }
      }

      if (latest.cleanupPending.blob && latest.blobUrl) {
        try {
          await apiRequest<void>("/api/blobs", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ blobUrl: latest.blobUrl }),
            signal,
          });
          latest = await updateRecordingJob(localId, {
            cleanupPending: {
              ...latest.cleanupPending,
              blob: false,
            },
          });
          setJob(latest);
        } catch {
          failures.push("audio");
        }
      }

      if (failures.length > 0) {
        latest = await updateRecordingJob(localId, {
          error: {
            code: "REMOTE_CLEANUP_FAILED",
            message: `La copie distante (${failures
              .map((item) => (item === "audio" ? "l’audio" : "la transcription"))
              .join(" et ")}) n’a pas pu être supprimée. Réessaie cette étape sans réenregistrer.`,
            retryable: true,
            step: "cleanup",
          },
        });
      } else if (latest.error?.step === "cleanup") {
        latest = await updateRecordingJob(localId, { error: undefined });
      }

      setJob(latest);
      return latest;
    },
    [localId],
  );

  const run = useCallback(async () => {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let activeStep: "upload" | "transcription" = "upload";

    try {
      const recovered = await getRecoveredRecording(localId);
      let current = await getRecordingJob(localId);
      if (!recovered || !current) {
        throw new ApiFailure(
          "LOCAL_RECORDING_MISSING",
          "L’enregistrement local est introuvable.",
        );
      }

      if (current.stage === "reviewing") {
        await cleanRemoteCopies(current, controller.signal);
        return;
      }

      if (!current.blobUrl) {
        current = await updateRecordingJob(localId, {
          stage: "uploading",
          error: undefined,
        });
        setJob(current);
        setUploadProgress(0);

        const blobUrl = await uploadRecording(
          recovered,
          setUploadProgress,
          controller.signal,
        );
        current = await updateRecordingJob(localId, {
          stage: "uploading",
          blobUrl,
          cleanupPending: {
            ...current.cleanupPending,
            blob: true,
          },
        });
        setJob(current);
      }

      activeStep = "transcription";
      if (!current.transcriptId) {
        const submitted = await apiRequest<{
          transcriptId: string;
          status: "queued";
        }>("/api/transcriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blobUrl: current.blobUrl }),
          signal: controller.signal,
        });

        current = await updateRecordingJob(localId, {
          stage: "transcribing",
          transcriptId: submitted.transcriptId,
          transcriptionStatus: submitted.status,
          error: undefined,
        });
        setJob(current);
      }

      if (!current.transcriptId) {
        throw new ApiFailure(
          "TRANSCRIPT_ID_MISSING",
          "La transcription distante est introuvable.",
        );
      }
      const transcriptId = current.transcriptId;

      while (!controller.signal.aborted) {
        await waitUntilVisible(controller.signal);
        const result = await apiRequest<unknown>(
          `/api/transcriptions/${encodeURIComponent(transcriptId)}`,
          { method: "GET", signal: controller.signal },
        );

        const completed = completedTranscriptionSchema.safeParse(result);
        if (completed.success) {
          current = await saveTranscriptionResult(localId, {
            language: completed.data.language,
            utterances: completed.data.utterances as TranscriptUtterance[],
          });
          setJob(current);
          await cleanRemoteCopies(current, controller.signal);
          return;
        }

        const pending = result as {
          status?: "queued" | "processing" | "error";
          error?: string;
        };
        if (pending.status === "error") {
          throw new ApiFailure(
            "TRANSCRIPTION_FAILED",
            pending.error || "AssemblyAI n’a pas pu transcrire cet audio.",
          );
        }
        if (
          pending.status !== "queued" &&
          pending.status !== "processing"
        ) {
          throw new ApiFailure(
            "INVALID_TRANSCRIPTION_RESPONSE",
            "AssemblyAI a retourné un statut inattendu.",
          );
        }

        if (current.transcriptionStatus !== pending.status) {
          current = await updateRecordingJob(localId, {
            stage: "transcribing",
            transcriptionStatus: pending.status,
            error: undefined,
          });
          setJob(current);
        }
        await delay(POLL_INTERVAL_MS, controller.signal);
      }
    } catch (runError) {
      if (runError instanceof DOMException && runError.name === "AbortError") {
        return;
      }

      const message =
        runError instanceof ApiFailure
          ? runError.message
          : activeStep === "upload"
            ? "L’envoi a été interrompu. La prochaine tentative repartira du fichier local complet."
            : "La transcription est temporairement indisponible.";
      const code =
        runError instanceof ApiFailure ? runError.code : "PROCESSING_FAILED";
      const updated = await updateRecordingJob(localId, {
        error: {
          code,
          message,
          retryable: true,
          step: activeStep,
        },
      }).catch(() => undefined);
      if (updated) {
        setJob(updated);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = undefined;
      }
      busyRef.current = false;
      setBusy(false);
    }
  }, [cleanRemoteCopies, localId]);

  const swapSpeakerRoles = useCallback(async () => {
    if (!job) {
      return;
    }

    const updated = await updateRecordingJob(localId, {
      speakerRolesSwapped: !job.speakerRolesSwapped,
    });
    setJob(updated);
  }, [job, localId]);

  useEffect(() => {
    let cancelled = false;

    getRecordingJob(localId)
      .then((value) => {
        if (!cancelled) {
          setJob(value);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [localId]);

  useEffect(() => {
    if (
      job?.stage === "transcribing" &&
      job.transcriptId &&
      !job.error &&
      !busyRef.current
    ) {
      void run();
    }
  }, [job, run]);

  return {
    job,
    loading,
    busy,
    uploadProgress,
    run,
    refresh,
    swapSpeakerRoles,
  };
}

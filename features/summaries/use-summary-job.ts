"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { roleForSpeaker } from "@/features/transcription/speaker-roles";
import {
  saveSummaryResult,
  updateRecordingJob,
} from "@/lib/indexed-db/recordings";
import type { Recording, RecordingJob } from "@/lib/indexed-db/types";
import {
  interviewSummarySchema,
  type SummaryLanguagePreference,
} from "@/lib/summaries/schema";

export function useSummaryJob({
  localId,
  job,
  recording,
  onJobChange,
}: {
  localId: string;
  job?: RecordingJob;
  recording?: Recording;
  onJobChange: () => Promise<RecordingJob | undefined>;
}) {
  const [chosenPreference, setChosenPreference] =
    useState<SummaryLanguagePreference>("auto");
  const [hasChosenPreference, setHasChosenPreference] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | undefined>(undefined);

  const preference = hasChosenPreference
    ? chosenPreference
    : job?.summaryLanguagePreference ?? "auto";

  const setPreference = useCallback((value: SummaryLanguagePreference) => {
    setHasChosenPreference(true);
    setChosenPreference(value);
  }, []);

  const run = useCallback(async () => {
    if (busyRef.current || !job || !recording) {
      return;
    }

    const utterances = job.utterances ?? [];
    if (utterances.length === 0) {
      const updated = await updateRecordingJob(localId, {
        stage: "summarizing",
        error: {
          code: "EMPTY_TRANSCRIPT",
          message: "La transcription ne contient aucune parole à résumer.",
          retryable: false,
          step: "summary",
        },
      });
      await onJobChange();
      return updated;
    }

    busyRef.current = true;
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await updateRecordingJob(localId, {
        stage: "summarizing",
        summaryLanguagePreference: preference,
        error: undefined,
      });
      await onJobChange();

      const response = await fetch("/api/summaries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          languagePreference: preference,
          detectedLanguage:
            job.language === "fr" || job.language === "en"
              ? job.language
              : undefined,
          interviewee: recording.intervieweeName,
          context: recording.topic,
          utterances: utterances.map((utterance) => ({
            role: roleForSpeaker(
              utterances,
              utterance.speaker,
              job.speakerRolesSwapped,
            ),
            text: utterance.text,
            start_ms: utterance.start,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          code?: string;
          message?: string;
          retryable?: boolean;
        } | null;
        throw {
          code: body?.code || "SUMMARY_FAILED",
          message:
            body?.message ||
            "Le résumé est temporairement indisponible. Relance uniquement cette étape.",
          retryable: body?.retryable ?? true,
        };
      }

      const parsed = interviewSummarySchema.safeParse(await response.json());
      if (!parsed.success) {
        throw {
          code: "INVALID_SUMMARY_OUTPUT",
          message:
            "Le résumé reçu est incomplet. Relance uniquement cette étape.",
          retryable: true,
        };
      }

      await saveSummaryResult(localId, parsed.data, preference);
      await onJobChange();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      const known = error as {
        code?: string;
        message?: string;
        retryable?: boolean;
      };
      await updateRecordingJob(localId, {
        stage: "summarizing",
        error: {
          code: known.code || "SUMMARY_FAILED",
          message:
            known.message ||
            "Le résumé est temporairement indisponible. Relance uniquement cette étape.",
          retryable: known.retryable ?? true,
          step: "summary",
        },
      });
      await onJobChange();
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = undefined;
      }
      busyRef.current = false;
      setBusy(false);
    }
  }, [job, localId, onJobChange, preference, recording]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return {
    busy,
    preference,
    setPreference,
    run,
  };
}

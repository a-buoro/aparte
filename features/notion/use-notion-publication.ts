"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { roleForSpeaker } from "@/features/transcription/speaker-roles";
import { buildNotionPlan } from "@/lib/notion/blocks";
import {
  completeNotionPublication,
  saveNotionBatchProgress,
  saveNotionPage,
  updateRecordingJob,
} from "@/lib/indexed-db/recordings";
import type { Recording, RecordingJob } from "@/lib/indexed-db/types";

const REQUEST_INTERVAL_MS = 350;

async function wait(milliseconds: number, signal: AbortSignal) {
  if (milliseconds <= 0) return;
  await new Promise<void>((resolve, reject) => {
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

export function useNotionPublication({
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
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | undefined>(undefined);

  const run = useCallback(async () => {
    if (busyRef.current || !job || !recording) return;

    if (!job.summary || !recording.notionParentPageId) {
      await updateRecordingJob(localId, {
        stage: "publishing",
        error: {
          code: "NOTION_PARENT_REQUIRED",
          message: "Choisis une page Notion parente avant de publier.",
          retryable: true,
          step: "notion",
        },
      });
      await onJobChange();
      return;
    }

    busyRef.current = true;
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let lastRequestAt = 0;

    async function notionRequest<T>(body: unknown): Promise<T> {
      const remaining =
        lastRequestAt + REQUEST_INTERVAL_MS - Date.now();
      await wait(remaining, controller.signal);

      const response = await fetch("/api/notion/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      lastRequestAt = Date.now();

      const result = (await response.json().catch(() => null)) as
        | (T & { code?: string; message?: string; retryable?: boolean })
        | null;
      if (!response.ok) {
        throw {
          code: result?.code || "NOTION_PUBLISH_FAILED",
          message:
            result?.message ||
            "La publication Notion est temporairement indisponible.",
          retryable: result?.retryable ?? true,
        };
      }
      return result as T;
    }

    try {
      let current = await updateRecordingJob(localId, {
        stage: "publishing",
        error: undefined,
      });
      await onJobChange();

      const utterances = current.utterances ?? [];
      const plan = buildNotionPlan({
        recording,
        summary: current.summary!,
        transcript: utterances.map((utterance) => ({
          role: roleForSpeaker(
            utterances,
            utterance.speaker,
            current.speakerRolesSwapped,
          ),
          text: utterance.text,
          start_ms: utterance.start,
        })),
      });

      if (!current.notionPageId) {
        const created = await notionRequest<{
          pageId: string;
          pageUrl?: string;
        }>({
          operation: "create",
          parentPageId: recording.notionParentPageId,
          title: plan.title,
        });
        current = await saveNotionPage(localId, created);
        await onJobChange();
      }

      if (!current.notionPageId) {
        throw {
          code: "NOTION_PAGE_ID_MISSING",
          message: "Notion n’a pas retourné l’identifiant de la page.",
          retryable: true,
        };
      }
      const notionPageId = current.notionPageId;

      for (let index = 0; index < plan.pageBatches.length; index += 1) {
        if (index <= current.notionLastAppendedBatchIndex) continue;

        const appended = await notionRequest<{ toggleBlockId?: string }>({
          operation: "append",
          blockId: notionPageId,
          children: plan.pageBatches[index],
        });
        current = await saveNotionBatchProgress(
          localId,
          index,
          appended.toggleBlockId,
        );
        await onJobChange();
      }

      if (
        plan.transcriptBatches.length > 0 &&
        !current.notionTranscriptToggleId
      ) {
        throw {
          code: "NOTION_TOGGLE_MISSING",
          message:
            "Le bloc de transcription Notion est introuvable. Réessaie cette étape.",
          retryable: true,
        };
      }

      for (
        let transcriptIndex = 0;
        transcriptIndex < plan.transcriptBatches.length;
        transcriptIndex += 1
      ) {
        const batchIndex = plan.pageBatches.length + transcriptIndex;
        if (batchIndex <= current.notionLastAppendedBatchIndex) continue;

        await notionRequest({
          operation: "append",
          blockId: current.notionTranscriptToggleId,
          children: plan.transcriptBatches[transcriptIndex],
        });
        current = await saveNotionBatchProgress(localId, batchIndex);
        await onJobChange();
      }

      const pageUrl =
        current.notionPageUrl ||
        `https://www.notion.so/${notionPageId.replaceAll("-", "")}`;
      await completeNotionPublication(localId, pageUrl);
      await onJobChange();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;

      const known = error as {
        code?: string;
        message?: string;
        retryable?: boolean;
      };
      await updateRecordingJob(localId, {
        stage: "publishing",
        error: {
          code: known.code || "NOTION_PUBLISH_FAILED",
          message:
            known.message ||
            "La publication Notion est temporairement indisponible.",
          retryable: known.retryable ?? true,
          step: "notion",
        },
      });
      await onJobChange();
    } finally {
      if (abortRef.current === controller) abortRef.current = undefined;
      busyRef.current = false;
      setBusy(false);
    }
  }, [job, localId, onJobChange, recording]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return { busy, run };
}

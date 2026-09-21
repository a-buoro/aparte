"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import {
  appendChunk,
  createRecording,
  finalizeRecording,
  getRecoveredRecording,
  getStorageEstimate,
  requestPersistentStorage,
  updateRecordingStatus,
} from "@/lib/indexed-db/recordings";
import type {
  RecordingDraft,
  RecoveredRecording,
} from "@/lib/indexed-db/types";
import {
  chooseSupportedMimeType,
  recorderTransition,
  type RecorderAction,
  type RecorderPhase,
} from "@/features/recorder/recorder-utils";

const MINIMUM_FREE_BYTES = 75_000_000;
const CHUNK_INTERVAL_MS = 10_000;

type WakeLockManager = {
  request(type: "screen"): Promise<WakeLockSentinel>;
};

function errorMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "Accès au micro refusé. Autorise le micro dans les réglages du navigateur puis réessaie.";
    }
    if (error.name === "NotFoundError") {
      return "Aucun micro n’a été détecté sur cet appareil.";
    }
    if (error.name === "QuotaExceededError") {
      return "Le stockage local est plein. Libère de l’espace avant de recommencer.";
    }
  }

  return error instanceof Error
    ? error.message
    : "L’enregistrement n’a pas pu démarrer.";
}

export function useRecorder() {
  const [phase, reducePhase] = useReducer(
    (current: RecorderPhase, action: RecorderAction) =>
      recorderTransition(current, action),
    "preparing",
  );
  const [durationMs, setDurationMs] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [result, setResult] = useState<RecoveredRecording>();

  const phaseRef = useRef<RecorderPhase>("preparing");
  const recorderRef = useRef<MediaRecorder | undefined>(undefined);
  const streamRef = useRef<MediaStream | undefined>(undefined);
  const audioContextRef = useRef<AudioContext | undefined>(undefined);
  const animationRef = useRef<number>(0);
  const animateRef = useRef<() => void>(() => undefined);
  const wakeLockRef = useRef<WakeLockSentinel | undefined>(undefined);
  const localIdRef = useRef("");
  const sequenceRef = useRef(0);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  const elapsedRef = useRef(0);
  const segmentStartedAtRef = useRef(0);
  const analyserRef = useRef<AnalyserNode | undefined>(undefined);
  const backgroundedRef = useRef(false);

  const transition = useCallback((action: RecorderAction) => {
    phaseRef.current = recorderTransition(phaseRef.current, action);
    reducePhase(action);
  }, []);

  const currentDuration = useCallback(() => {
    if (phaseRef.current === "recording") {
      return elapsedRef.current + performance.now() - segmentStartedAtRef.current;
    }
    return elapsedRef.current;
  }, []);

  const requestWakeLock = useCallback(async () => {
    const manager = (navigator as Navigator & { wakeLock?: WakeLockManager })
      .wakeLock;

    if (!manager || document.visibilityState !== "visible") {
      setWakeLockActive(false);
      return;
    }

    try {
      const sentinel = await manager.request("screen");
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener(
        "release",
        () => {
          setWakeLockActive(false);
        },
        { once: true },
      );
    } catch {
      setWakeLockActive(false);
      setWarning(
        "Le verrouillage d’écran n’est pas disponible. Garde l’écran allumé manuellement.",
      );
    }
  }, []);

  const stopMeter = useCallback(() => {
    cancelAnimationFrame(animationRef.current);
    setLevel(0);
    void audioContextRef.current?.close();
    audioContextRef.current = undefined;
    analyserRef.current = undefined;
  }, []);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = undefined;
  }, []);

  const animate = useCallback(() => {
    const analyser = analyserRef.current;
    if (analyser) {
      const values = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(values);
      const sum = values.reduce((total, value) => {
        const normalized = (value - 128) / 128;
        return total + normalized * normalized;
      }, 0);
      setLevel(Math.min(1, Math.sqrt(sum / values.length) * 3.2));
    }

    setDurationMs(currentDuration());
    animationRef.current = requestAnimationFrame(() => animateRef.current());
  }, [currentDuration]);

  useEffect(() => {
    animateRef.current = animate;
  }, [animate]);

  const startRecording = useCallback(
    async (draft: RecordingDraft) => {
      transition({ type: "REQUEST" });
      setError("");
      setWarning("");
      setResult(undefined);
      elapsedRef.current = 0;
      sequenceRef.current = 0;
      writeChainRef.current = Promise.resolve();

      try {
        if (!window.isSecureContext) {
          throw new Error(
            "Le micro exige une connexion HTTPS (ou localhost en développement).",
          );
        }
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
          throw new Error(
            "Ce navigateur ne prend pas en charge l’enregistrement audio.",
          );
        }

        const mimeType = chooseSupportedMimeType(MediaRecorder.isTypeSupported);
        if (!mimeType) {
          throw new Error(
            "Aucun format audio compatible (WebM/Opus ou MP4) n’est disponible.",
          );
        }

        const storage = await getStorageEstimate();
        if (
          storage &&
          storage.quota > 0 &&
          storage.remaining < MINIMUM_FREE_BYTES
        ) {
          throw new DOMException(
            "Espace local insuffisant",
            "QuotaExceededError",
          );
        }
        void requestPersistentStorage();

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: { ideal: 1 },
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        streamRef.current = stream;

        const recorder = new MediaRecorder(stream, {
          mimeType,
          audioBitsPerSecond: 64_000,
        });
        recorderRef.current = recorder;

        const recording = await createRecording(
          draft,
          recorder.mimeType || mimeType,
        );
        localIdRef.current = recording.localId;

        recorder.addEventListener("dataavailable", (event) => {
          if (event.data.size === 0) {
            return;
          }

          const sequence = sequenceRef.current++;
          writeChainRef.current = writeChainRef.current
            .then(() => appendChunk(recording.localId, sequence, event.data))
            .then(() =>
              updateRecordingStatus(
                recording.localId,
                phaseRef.current === "paused" ? "paused" : "recording",
                currentDuration(),
              ),
            );
          writeChainRef.current.catch((writeError) => {
            setError(errorMessage(writeError));
            transition({ type: "FAIL" });
            if (recorder.state !== "inactive") {
              recorder.stop();
            }
            stopTracks();
          });
        });

        for (const track of stream.getAudioTracks()) {
          track.addEventListener("mute", () => {
            setWarning(
              "Le signal du micro a été interrompu. Vérifie que l’app reste au premier plan.",
            );
          });
          track.addEventListener("ended", () => {
            setError(
              "Le micro a été déconnecté. Les tranches déjà reçues restent conservées.",
            );
          });
        }

        const audioContext = new AudioContext();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        audioContext.createMediaStreamSource(stream).connect(analyser);
        audioContextRef.current = audioContext;
        analyserRef.current = analyser;

        recorder.start(CHUNK_INTERVAL_MS);
        segmentStartedAtRef.current = performance.now();
        transition({ type: "START" });
        void requestWakeLock();
        animationRef.current = requestAnimationFrame(animate);
      } catch (startError) {
        stopTracks();
        stopMeter();
        setError(errorMessage(startError));
        transition({ type: "FAIL" });
      }
    },
    [
      animate,
      currentDuration,
      requestWakeLock,
      stopMeter,
      stopTracks,
      transition,
    ],
  );

  const pauseRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") {
      return;
    }

    elapsedRef.current += performance.now() - segmentStartedAtRef.current;
    recorder.pause();
    transition({ type: "PAUSE" });
    setDurationMs(elapsedRef.current);
    await updateRecordingStatus(localIdRef.current, "paused", elapsedRef.current);
  }, [transition]);

  const resumeRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "paused") {
      return;
    }

    recorder.resume();
    segmentStartedAtRef.current = performance.now();
    transition({ type: "RESUME" });
    await updateRecordingStatus(
      localIdRef.current,
      "recording",
      elapsedRef.current,
    );
    void requestWakeLock();
  }, [requestWakeLock, transition]);

  const stopRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      return;
    }

    if (recorder.state === "recording") {
      elapsedRef.current += performance.now() - segmentStartedAtRef.current;
    }
    const finalDuration = elapsedRef.current;
    transition({ type: "STOP" });
    setDurationMs(finalDuration);

    try {
      const stopped = new Promise<void>((resolve) => {
        recorder.addEventListener("stop", () => resolve(), { once: true });
      });
      recorder.requestData();
      recorder.stop();
      await stopped;
      await writeChainRef.current;
      await finalizeRecording(localIdRef.current, finalDuration);

      const recovered = await getRecoveredRecording(localIdRef.current);
      if (!recovered || recovered.chunkCount === 0) {
        throw new Error("Aucune donnée audio n’a été reçue.");
      }

      setResult(recovered);
      transition({ type: "REVIEW" });
    } catch (stopError) {
      setError(errorMessage(stopError));
      transition({ type: "FAIL" });
    } finally {
      stopTracks();
      stopMeter();
      await wakeLockRef.current?.release().catch(() => undefined);
      wakeLockRef.current = undefined;
      setWakeLockActive(false);
    }
  }, [stopMeter, stopTracks, transition]);

  const reset = useCallback(() => {
    setError("");
    setWarning("");
    setDurationMs(0);
    setResult(undefined);
    localIdRef.current = "";
    elapsedRef.current = 0;
    transition({ type: "RESET" });
  }, [transition]);

  useEffect(() => {
    function handleVisibilityChange() {
      const active =
        phaseRef.current === "recording" || phaseRef.current === "paused";

      if (!active) {
        return;
      }

      if (document.visibilityState === "hidden") {
        backgroundedRef.current = true;
        return;
      }

      if (backgroundedRef.current) {
        backgroundedRef.current = false;
        setWarning(
          "L’app est revenue au premier plan. Écoute l’audio avant l’envoi : iOS peut avoir suspendu le micro.",
        );
      }
      void requestWakeLock();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [requestWakeLock]);

  useEffect(
    () => () => {
      cancelAnimationFrame(animationRef.current);
      if (recorderRef.current?.state !== "inactive") {
        recorderRef.current?.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      void audioContextRef.current?.close();
      void wakeLockRef.current?.release().catch(() => undefined);
    },
    [],
  );

  return {
    phase,
    durationMs,
    level,
    error,
    warning,
    wakeLockActive,
    result,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    reset,
  };
}

export const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/mp4",
] as const;

export function chooseSupportedMimeType(
  isSupported: (mimeType: string) => boolean,
) {
  return MIME_CANDIDATES.find(isSupported);
}

export function formatDuration(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function formatFileSize(bytes: number) {
  if (bytes < 1_000_000) {
    return `${Math.max(1, Math.round(bytes / 1_000))} ko`;
  }

  return `${(bytes / 1_000_000).toLocaleString("fr-FR", {
    maximumFractionDigits: 1,
  })} Mo`;
}

export type RecorderPhase =
  | "preparing"
  | "requesting"
  | "recording"
  | "paused"
  | "stopping"
  | "review"
  | "error";

export type RecorderAction =
  | { type: "REQUEST" }
  | { type: "START" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "STOP" }
  | { type: "REVIEW" }
  | { type: "FAIL" }
  | { type: "RESET" };

export function recorderTransition(
  phase: RecorderPhase,
  action: RecorderAction,
): RecorderPhase {
  const transitions: Partial<
    Record<RecorderPhase, Partial<Record<RecorderAction["type"], RecorderPhase>>>
  > = {
    preparing: { REQUEST: "requesting" },
    requesting: { START: "recording", FAIL: "error" },
    recording: { PAUSE: "paused", STOP: "stopping", FAIL: "error" },
    paused: { RESUME: "recording", STOP: "stopping", FAIL: "error" },
    stopping: { REVIEW: "review", FAIL: "error" },
    review: { RESET: "preparing" },
    error: { RESET: "preparing", REQUEST: "requesting" },
  };

  return transitions[phase]?.[action.type] ?? phase;
}

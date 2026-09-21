import type { TranscriptUtterance } from "@/lib/indexed-db/types";

export type InterviewRole = "Interviewer" | "Interviewé";

export function roleForSpeaker(
  utterances: TranscriptUtterance[],
  speaker: string,
  swapped: boolean,
): InterviewRole {
  const firstSpeaker = utterances[0]?.speaker;
  const isFirst = speaker === firstSpeaker;

  if (swapped) {
    return isFirst ? "Interviewé" : "Interviewer";
  }

  return isFirst ? "Interviewer" : "Interviewé";
}

import type {
  InterviewSummary,
  SummaryRequest,
} from "@/lib/summaries/schema";

export interface SummaryProvider {
  summarize(input: SummaryRequest): Promise<InterviewSummary>;
}

export class SummaryOutputError extends Error {
  constructor() {
    super("Le résumé reçu ne respecte pas le format attendu.");
    this.name = "SummaryOutputError";
  }
}

export class SummaryTimeoutError extends Error {
  constructor() {
    super("Mistral n’a pas répondu avant la limite de temps.");
    this.name = "SummaryTimeoutError";
  }
}

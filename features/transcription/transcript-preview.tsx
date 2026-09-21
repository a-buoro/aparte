import { ArrowLeftRight, Languages, MessageSquareText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/features/recorder/recorder-utils";
import type { RecordingJob } from "@/lib/indexed-db/types";

function languageName(code?: string) {
  if (code === "fr") return "Français";
  if (code === "en") return "Anglais";
  return code?.toUpperCase() || "Non détectée";
}

export function TranscriptPreview({
  job,
  onSwap,
}: {
  job: RecordingJob;
  onSwap: () => void;
}) {
  const utterances = job.utterances ?? [];
  const firstSpeaker = utterances[0]?.speaker;

  function roleFor(speaker: string) {
    const isFirst = speaker === firstSpeaker;
    if (job.speakerRolesSwapped) {
      return isFirst ? "Interviewé" : "Interviewer";
    }
    return isFirst ? "Interviewer" : "Interviewé";
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Languages aria-hidden="true" className="size-4 text-primary" />
            <span className="text-sm font-medium">
              Langue : {languageName(job.language)}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Le premier locuteur détecté est « Interviewer » par défaut.
          </p>
        </div>
        <Button onClick={onSwap} type="button" variant="outline">
          <ArrowLeftRight aria-hidden="true" />
          Inverser les rôles
        </Button>
      </div>

      {utterances.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <MessageSquareText
            aria-hidden="true"
            className="mx-auto size-6 text-muted-foreground"
          />
          <p className="mt-3 font-medium">Aucune parole détectée</p>
          <p className="mt-1 text-sm text-muted-foreground">
            L’audio est conservé localement pour permettre un nouvel essai.
          </p>
        </div>
      ) : (
        <div className="max-h-[34rem] space-y-3 overflow-y-auto pr-1">
          {utterances.map((utterance, index) => {
            const role = roleFor(utterance.speaker);
            const interviewer = role === "Interviewer";
            return (
              <article
                className={`rounded-2xl border p-4 ${
                  interviewer
                    ? "mr-5 bg-primary/5"
                    : "ml-5 bg-accent/5"
                }`}
                key={`${utterance.start}-${utterance.speaker}-${index}`}
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <Badge variant={interviewer ? "secondary" : "outline"}>
                    {role}
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatDuration(utterance.start)}
                  </span>
                </div>
                <p className="text-sm leading-6">{utterance.text}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

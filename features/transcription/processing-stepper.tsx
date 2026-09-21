import {
  Check,
  CloudUpload,
  FileSearch,
  MessagesSquare,
  Send,
  Sparkles,
} from "lucide-react";

import { Progress } from "@/components/ui/progress";
import type { JobStage } from "@/lib/indexed-db/types";

const steps = [
  { key: "uploading", label: "Envoi", icon: CloudUpload },
  { key: "transcribing", label: "Transcription", icon: FileSearch },
  { key: "reviewing", label: "Aperçu", icon: MessagesSquare },
  { key: "summarizing", label: "Résumé", icon: Sparkles },
  { key: "publishing", label: "Notion", icon: Send },
] as const;

function stepState(stage: JobStage, key: (typeof steps)[number]["key"]) {
  const stageIndex: Record<JobStage, number> = {
    recorded: -1,
    uploading: 0,
    transcribing: 1,
    reviewing: 2,
    summarizing: 3,
    publishing: 4,
    done: 5,
  };
  const index = steps.findIndex((step) => step.key === key);

  if (index < stageIndex[stage]) return "complete";
  if (index === stageIndex[stage]) return "active";
  return "upcoming";
}

export function ProcessingStepper({
  stage,
  uploadProgress,
}: {
  stage: JobStage;
  uploadProgress: number;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <ol className="grid grid-cols-5 gap-1" aria-label="Traitement de l’entretien">
        {steps.map(({ key, label, icon: Icon }, index) => {
          const state = stepState(stage, key);
          return (
            <li
              aria-current={state === "active" ? "step" : undefined}
              className="relative flex min-w-0 flex-col items-center text-center"
              key={key}
            >
              {index > 0 ? (
                <span
                  aria-hidden="true"
                  className={`absolute right-1/2 top-4 h-px w-full ${
                    state === "active" || state === "complete"
                      ? "bg-primary"
                      : "bg-border"
                  }`}
                />
              ) : null}
              <span
                className={`relative z-10 flex size-9 items-center justify-center rounded-full border ${
                  state === "complete"
                    ? "border-primary bg-primary text-primary-foreground"
                    : state === "active"
                      ? "border-primary bg-card text-primary ring-4 ring-primary/10"
                      : "border-border bg-card text-muted-foreground"
                }`}
              >
                {state === "complete" ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : (
                  <Icon aria-hidden="true" className="size-4" />
                )}
              </span>
              <span
                className={`mt-2 text-[0.65rem] font-medium leading-tight sm:text-xs ${
                  state === "active" ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      {stage === "uploading" ? (
        <Progress
          aria-label="Progression de l’envoi"
          className="mt-4"
          value={uploadProgress}
        />
      ) : null}
    </div>
  );
}

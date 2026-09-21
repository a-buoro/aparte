import {
  CalendarClock,
  CheckSquare2,
  CircleDot,
  MessageCircleQuestion,
  Sparkles,
  UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDuration } from "@/features/recorder/recorder-utils";
import type { InterviewSummary } from "@/lib/summaries/schema";

export function SummaryPreview({ summary }: { summary: InterviewSummary }) {
  return (
    <section className="space-y-6 rounded-2xl border bg-card p-5 sm:p-6">
      <header>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge>
            <Sparkles aria-hidden="true" />
            Résumé
          </Badge>
          <Badge variant="outline">
            {summary.language === "fr" ? "Français" : "English"}
          </Badge>
        </div>
        <h2 className="text-2xl font-semibold tracking-tight">
          {summary.title}
        </h2>
        {summary.interviewee ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <UserRound aria-hidden="true" className="size-4" />
            {summary.interviewee}
          </p>
        ) : null}
        <p className="mt-4 text-sm leading-6">{summary.context_summary}</p>
      </header>

      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <MessageCircleQuestion aria-hidden="true" className="size-5 text-primary" />
          Questions abordées
        </h3>
        {summary.questions.length > 0 ? (
          <div className="mt-3 space-y-3">
            {summary.questions.map((question, index) => (
              <article
                className="rounded-xl bg-muted/50 p-4"
                key={`${question.start_ms}-${index}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h4 className="font-medium">{question.question}</h4>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {formatDuration(question.start_ms)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {question.summary}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucune question explicite détectée.
          </p>
        )}
      </div>

      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <CircleDot aria-hidden="true" className="size-5 text-primary" />
          Points clés
        </h3>
        {summary.key_points.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {summary.key_points.map((point, index) => (
              <li className="flex gap-2 text-sm leading-6" key={index}>
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                {point}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucun point clé supplémentaire.
          </p>
        )}
      </div>

      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <CheckSquare2 aria-hidden="true" className="size-5 text-primary" />
          Actions
        </h3>
        {summary.action_items.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {summary.action_items.map((action, index) => (
              <li className="rounded-xl border p-3 text-sm" key={index}>
                <p>{action.text}</p>
                {action.owner || action.due ? (
                  <p className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {action.owner ? (
                      <span className="flex items-center gap-1">
                        <UserRound aria-hidden="true" className="size-3.5" />
                        {action.owner}
                      </span>
                    ) : null}
                    {action.due ? (
                      <span className="flex items-center gap-1">
                        <CalendarClock aria-hidden="true" className="size-3.5" />
                        {action.due}
                      </span>
                    ) : null}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucune action explicite dans l’entretien.
          </p>
        )}
      </div>
    </section>
  );
}

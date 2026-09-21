import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { RecorderFlow } from "@/features/recorder/recorder-flow";

export const metadata = {
  title: "Nouvel entretien",
};

export default function NewInterviewPage() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          href="/"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Accueil
        </Link>
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Nouvel entretien
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Prépare l’échange, puis laisse tourner.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            Chaque tranche est conservée localement. Le micro ne démarre
            qu’après ton accord explicite.
          </p>
        </div>
        <RecorderFlow />
      </main>
    </AppShell>
  );
}

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { RecoveredRecordingView } from "@/features/recorder/recovered-recording";

export const metadata = {
  title: "Entretien récupéré",
};

export default async function RecoveredInterviewPage({
  params,
}: {
  params: Promise<{ localId: string }>;
}) {
  const { localId } = await params;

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
            Reprise locale
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Vérifie l’enregistrement récupéré.
          </h1>
        </div>
        <RecoveredRecordingView localId={localId} />
      </main>
    </AppShell>
  );
}

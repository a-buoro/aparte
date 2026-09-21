import Link from "next/link";
import { ArrowRight, CloudUpload, HardDrive, Mic } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { RecordingList } from "@/features/recorder/recording-list";
import { cn } from "@/lib/utils";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ nettoyage?: string }>;
}) {
  const { nettoyage } = await searchParams;

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-14">
        <section className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-16 size-56 rounded-full border-[36px] border-white/5"
          />
          <div className="relative max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary-foreground/80">
              Carnet d’entretiens
            </p>
            <h1 className="mt-4 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
              La conversation d’abord. Le reste attendra.
            </h1>
            <p className="mt-4 max-w-xl text-pretty leading-7 text-primary-foreground/75">
              Lance un enregistrement fiable, garde chaque tranche sur cet
              appareil et reprends exactement là où tu t’es arrêté.
            </p>
            <Link
              className={cn(
                buttonVariants({ size: "lg" }),
                "mt-7 h-12 rounded-xl bg-accent px-5 text-base text-accent-foreground hover:bg-accent/90",
              )}
              href="/entretiens/nouveau"
            >
              <Mic aria-hidden="true" />
              Nouvel entretien
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </section>

        {nettoyage === "differe" ? (
          <p
            className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
            role="status"
          >
            L’entretien a été retiré de cet appareil. Si une copie distante
            existe encore, le nettoyage quotidien la supprime après 24 heures.
          </p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border bg-card p-4">
            <HardDrive className="size-5 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold">Sauvegarde par tranches</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Environ toutes les 10 secondes
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-4">
            <CloudUpload className="size-5 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold">Envoi après validation</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              L’audio ne quitte l’appareil que lorsque tu l’envoies
            </p>
          </div>
        </div>

        <section className="mt-10">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Sur cet appareil
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              Entretiens à reprendre
            </h2>
          </div>
          <RecordingList />
        </section>
      </main>
    </AppShell>
  );
}

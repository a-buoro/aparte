import Link from "next/link";
import { ArrowRight, HardDrive, Mic, ShieldCheck } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { RecordingList } from "@/features/recorder/recording-list";
import { cn } from "@/lib/utils";

export default function Home() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-14">
        <section className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-16 size-56 rounded-full border-[36px] border-white/5"
          />
          <div className="relative max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary-foreground/65">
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

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border bg-card p-4">
            <HardDrive className="size-5 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold">Sauvegarde par tranches</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Environ toutes les 10 secondes
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-4">
            <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold">Aucun envoi externe</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Pendant ce jalon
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

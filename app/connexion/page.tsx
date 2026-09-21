import { Mic2, ShieldCheck } from "lucide-react";

import { LoginForm } from "@/components/login-form";

const fallbackErrors: Record<string, string> = {
  identifiants: "Mot de passe incorrect.",
  limite: "Trop de tentatives. Réessaie dans quelques minutes.",
  origine: "Origine de la requête refusée.",
  configuration: "La connexion n’est pas configurée sur ce serveur.",
};

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { erreur } = await searchParams;

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <div
        aria-hidden="true"
        className="absolute -right-28 -top-24 size-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Mic2 aria-hidden="true" className="size-5" />
          </div>
          <div>
            <p className="font-semibold tracking-tight">Aparté</p>
            <p className="text-sm text-muted-foreground">
              Carnet d’entretiens
            </p>
          </div>
        </div>

        <section className="rounded-3xl border bg-card p-6 shadow-[0_24px_80px_-36px_rgba(30,41,59,0.35)] sm:p-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Espace privé
          </p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight">
            Retrouve tes entretiens, en toute simplicité.
          </h1>
          <p className="mb-7 mt-3 text-pretty leading-7 text-muted-foreground">
            Un mot de passe unique protège l’enregistrement et les données
            conservées sur cet appareil.
          </p>

          <LoginForm initialError={erreur ? fallbackErrors[erreur] : ""} />

          <div className="mt-6 flex items-start gap-2.5 border-t pt-5 text-sm text-muted-foreground">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary"
            />
            <p>
              Les tentatives répétées sont ralenties. La session est stockée
              dans un cookie sécurisé et illisible par le navigateur.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

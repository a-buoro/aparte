"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Mic2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/connexion");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-svh pb-[env(safe-area-inset-bottom)]">
      <header className="sticky top-0 z-20 border-b bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link
            className="flex min-h-11 items-center gap-2.5 font-semibold tracking-tight"
            href="/"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Mic2 aria-hidden="true" className="size-4" />
            </span>
            Aparté
          </Link>
          <nav aria-label="Compte">
            <Button
              aria-label="Se déconnecter"
              className="size-11"
              disabled={pending}
              onClick={logout}
              size="icon"
              variant="ghost"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}

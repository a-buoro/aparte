"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  FileText,
  LoaderCircle,
  Search,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { NotionPageChoice } from "@/lib/notion/types";

const LAST_PAGE_KEY = "aparte:last-notion-parent";

export function NotionPagePicker({
  value,
  onChange,
}: {
  value?: NotionPageChoice;
  onChange: (page: NotionPageChoice) => void;
}) {
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState<NotionPageChoice[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (value) {
      return;
    }

    try {
      const stored = localStorage.getItem(LAST_PAGE_KEY);
      if (!stored) return;
      const page = JSON.parse(stored) as Partial<NotionPageChoice>;
      if (typeof page.id === "string" && typeof page.title === "string") {
        onChange({
          id: page.id,
          title: page.title,
          url: typeof page.url === "string" ? page.url : undefined,
        });
      }
    } catch {
      localStorage.removeItem(LAST_PAGE_KEY);
    }
  }, [onChange, value]);

  async function search(cursor?: string) {
    setLoading(true);
    setError("");

    try {
      const parameters = new URLSearchParams({ q: query.trim() });
      if (cursor) parameters.set("cursor", cursor);
      const response = await fetch(`/api/notion/pages?${parameters}`);
      const body = (await response.json()) as {
        pages?: NotionPageChoice[];
        nextCursor?: string | null;
        message?: string;
      };

      if (!response.ok) {
        throw new Error(body.message || "Recherche Notion indisponible.");
      }

      setPages((current) =>
        cursor ? [...current, ...(body.pages ?? [])] : body.pages ?? [],
      );
      setNextCursor(body.nextCursor ?? null);
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : "Recherche Notion indisponible.",
      );
    } finally {
      setLoading(false);
    }
  }

  function select(page: NotionPageChoice) {
    localStorage.setItem(LAST_PAGE_KEY, JSON.stringify(page));
    onChange(page);
    setEditing(false);
  }

  return (
    <div className="space-y-3">
      <Label
        htmlFor={value && !editing ? undefined : "notion-parent-search"}
      >
        Page Notion parente
      </Label>

      {value && !editing ? (
        <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{value.title}</p>
            <p className="text-xs text-muted-foreground">
              La sous-page sera créée ici
            </p>
          </div>
          <Button
            aria-label="Changer de page Notion"
            onClick={() => setEditing(true)}
            className="size-11"
            size="icon"
            type="button"
            variant="ghost"
          >
            <ChevronDown aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border p-3">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void search();
            }}
          >
            <Input
              aria-label="Rechercher une page Notion"
              id="notion-parent-search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par titre"
              value={query}
            />
            <Button
              aria-label="Lancer la recherche Notion"
              disabled={loading}
              className="size-11"
              size="icon"
              type="submit"
            >
              {loading ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Search aria-hidden="true" />
              )}
            </Button>
          </form>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {!loading && !error && pages.length === 0 ? (
            <p className="py-2 text-center text-xs text-muted-foreground">
              Lance une recherche parmi les pages partagées avec l’intégration.
            </p>
          ) : null}

          {pages.length > 0 ? (
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {pages.map((page) => (
                <button
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                  key={page.id}
                  onClick={() => select(page)}
                  type="button"
                >
                  <FileText
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="min-w-0 flex-1 truncate">{page.title}</span>
                  {value?.id === page.id ? (
                    <Check aria-hidden="true" className="size-4 text-primary" />
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          {nextCursor ? (
            <Button
              className="w-full"
              disabled={loading}
              onClick={() => void search(nextCursor)}
              type="button"
              variant="outline"
            >
              Afficher plus de pages
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

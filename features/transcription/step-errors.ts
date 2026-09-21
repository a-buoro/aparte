import type { RecordingJob } from "@/lib/indexed-db/types";

export const stepErrorCopy: Record<
  NonNullable<RecordingJob["error"]>["step"],
  { title: string; action: string }
> = {
  upload: {
    title: "Envoi interrompu",
    action: "Réessayer l’envoi complet",
  },
  transcription: {
    title: "Transcription interrompue",
    action: "Réessayer la transcription",
  },
  cleanup: {
    title: "Nettoyage distant interrompu",
    action: "Réessayer le nettoyage distant",
  },
  summary: {
    title: "Résumé interrompu",
    action: "Réessayer uniquement le résumé",
  },
  notion: {
    title: "Publication Notion interrompue",
    action: "Réessayer uniquement Notion",
  },
};

export function retryHint(retryable: boolean) {
  return retryable
    ? "L’audio local est conservé. Relance seulement cette étape, sans réenregistrer."
    : "L’audio local est conservé. Cette étape ne peut pas être relancée telle quelle.";
}

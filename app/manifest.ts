import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aparté — Carnet d’entretiens",
    short_name: "Aparté",
    description: "Enregistre et conserve les entretiens sur cet appareil.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#173f5f",
    lang: "fr",
    orientation: "portrait",
    icons: [
      {
        src: "/app-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Aparté",
  title: {
    default: "Aparté — Carnet d’entretiens",
    template: "%s · Aparté",
  },
  description:
    "Enregistrez vos entretiens et reprenez-les sans perdre une seule tranche audio.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Aparté",
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}

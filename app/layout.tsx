import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prospecte Pouya — Suivi CAC",
  description: "Tableau de suivi des commissaires aux comptes titulaires et des échéances de mandat.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}

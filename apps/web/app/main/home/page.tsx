import type { Metadata } from "next";

import { DashboardView } from "@/src/components/dashboard/dashboard-view";
import { APP_NAME } from "@/src/lib/app-identity";
import { routes } from "@/src/lib/routing/routes";

const TITLE = "Épiceries du monde près de chez vous, retrait gratuit";
const HEADLINE = "Les saveurs du monde, chez les épiceries de votre quartier";

export const metadata: Metadata = {
  title: `${TITLE} | ${APP_NAME}`,
  description: "Produits du monde : commandez en ligne chez les épiceries de votre quartier et retirez gratuitement en boutique.",
  alternates: { canonical: routes.main.home },
};

/** Public: a visitor discovers the shops near them before having an account (see `routes.ts`). */
export default function HomePage() {
  return (
    // The hero's visible headline is the page's h1.
    <DashboardView title={HEADLINE} />
  );
}

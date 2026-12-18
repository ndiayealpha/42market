import type { Metadata } from "next";

import { TermsOfSaleContent } from "@/src/features/legal/content/TermsOfSaleContent";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "CGU / CGV | 42 Markets",
  description: "Conditions générales d'utilisation et de vente de la marketplace 42 Markets : retrait en boutique, denrées périssables, rétractation, réclamations.",
  alternates: { canonical: routes.main.termsOfSale },
};

export default function TermsOfSalePage() {
  return <TermsOfSaleContent />;
}

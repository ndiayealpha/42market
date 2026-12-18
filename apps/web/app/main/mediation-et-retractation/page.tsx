import type { Metadata } from "next";

import { MediationContent } from "@/src/features/legal/content/MediationContent";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Médiation & droit de rétractation | 42 Markets",
  description: "Réclamations, médiateur de la consommation, droit de rétractation et formulaire type pour les achats sur 42 Markets.",
  alternates: { canonical: routes.main.mediation },
};

export default function MediationPage() {
  return <MediationContent />;
}

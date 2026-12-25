import type { Metadata } from "next";

import { LegalNoticeContent } from "@/src/features/legal/content/LegalNoticeContent";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Mentions Légales | 42 Markets",
  description: "Éditeur, directeur de la publication, hébergeur, statut de place de marché, propriété intellectuelle et données personnelles de 42 Markets.",
  alternates: { canonical: routes.main.legalNotice },
};

export default function LegalNoticePage() {
  return <LegalNoticeContent />;
}

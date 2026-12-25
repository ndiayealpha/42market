import type { Metadata } from "next";

import { buildFaqJsonLd } from "@/src/domain/faq";
import { FaqTemplate } from "@/src/features/faq/FaqTemplate";
import { getPlatformRules } from "@/src/lib/platform-rules.server";
import { routes } from "@/src/lib/routing/routes";
import { mockFaqRepository } from "@/src/services/faq.repository";

export const metadata: Metadata = {
  title: "FAQ Diaspora & Connaissance du Marché | 42 Markets",
  description: "Réponses aux questions fréquentes sur les commandes, le paiement, le retrait en épicerie (Click & Collect) et les services des épiceries partenaires.",
  alternates: { canonical: routes.main.faq },
};

/** Public, crawlable page — same `PROTECTED_EXCEPTIONS` treatment as `howItWorks`, no `verifySession`. */
export default async function FaqPage() {
  // The answers quote the platform rules (pickup lead time, express time…): read from the API, never hand-typed.
  const rules = await getPlatformRules();
  const items = await mockFaqRepository.list(rules);
  const jsonLd = buildFaqJsonLd({ items, canonicalUrl: routes.main.faq });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <FaqTemplate items={items} />
    </>
  );
}

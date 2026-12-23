import type { Metadata } from "next";

import { getCurrentUser } from "@/src/features/auth/server";
import { StoreRecommendationTemplate } from "@/src/features/store-recommendation/StoreRecommendationTemplate";
import { routes } from "@/src/lib/routing/routes";
import { catalogRepository } from "@/src/services/catalog.repository";

export const metadata: Metadata = {
  title: "Recommander une épicerie de quartier | 42 Markets",
  description: "Faites-nous découvrir votre commerçant exotique favori : notre équipe locale l'accompagne pour activer le Click & Collect sur 42 markets.",
  alternates: { canonical: routes.main.recommendStore },
};

/** PUBLIC (`PROTECTED_EXCEPTIONS`) — anyone can recommend a shop; a signed-in visitor just gets their email prefilled. */
export default async function RecommendStorePage() {
  const [user, stores] = await Promise.all([getCurrentUser(), catalogRepository.getAllStores()]);
  // Suggestions only (the field stays free text): the real neighborhoods and communes the network already covers.
  const areaSuggestions = Array.from(new Set(stores.flatMap((store) => [store.neighborhood, store.city]).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "fr")
  );

  return <StoreRecommendationTemplate areaSuggestions={areaSuggestions} initialEmail={user?.email ?? ""} />;
}

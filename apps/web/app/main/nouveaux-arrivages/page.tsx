import type { Metadata } from "next";

import { parseNewArrivalCategory } from "@/src/domain/new-arrival";
import { NewArrivalsView } from "@/src/features/new-arrivals/NewArrivalsView";
import { routes } from "@/src/lib/routing/routes";
import { newArrivalsRepository } from "@/src/services/new-arrivals.repository";

export const metadata: Metadata = {
  title: "Nouveaux arrivages par épicerie | 42 Markets",
  // The category filter is a view preference, not a distinct page — same canonical-without-params rule as the other filtered listing pages.
  alternates: { canonical: routes.main.newArrivals },
};

interface PageProps {
  searchParams: Promise<{ categorie?: string }>;
}

/** Public, like "Bons plans": recent arrivals are a discovery page (its "Voir mes notifications" link asks for a sign-in at the click). */
export default async function NewArrivalsPage({ searchParams }: PageProps) {
  const { categorie } = await searchParams;
  const categories = await newArrivalsRepository.getCategories();

  return <NewArrivalsView categories={categories} activeCategorySlug={parseNewArrivalCategory(categorie, categories)} />;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  getStoreNeighborhoods,
  getStoreOrigins,
  parseStoreListingNeighborhood,
  parseStoreListingOrigins,
  parseStoreListingServices,
  parseStoreListingSort,
  parseStoreListingToggle,
} from "@/src/domain/store-listing";
import { EpiceriesListingView } from "@/src/features/stores/EpiceriesListingView";
import { routes } from "@/src/lib/routing/routes";
import { catalogRepository } from "@/src/services/catalog.repository";

export const metadata: Metadata = {
  title: "Toutes les épiceries | 42 Markets",
  // Filters are a view preference, not a distinct page — same canonical-without-params rule as the per-store bons-plans page.
  alternates: { canonical: routes.main.epiceries },
};

interface PageProps {
  searchParams: Promise<{ quartier?: string; ouvert?: string; retrait?: string; promos?: string; tri?: string; vue?: string; origine?: string; service?: string }>;
}

/** PUBLIC — the discovery funnel's CTAs need an anonymous visitor to reach this page, same reasoning as `epicerieDetail`. */
export default async function EpiceriesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { quartier, ouvert, promos, tri, vue, origine, service } = params;
  // The "Carte" view is gone until a real multi-shop map exists: an old `?vue=` link lands on the grid with its other filters.
  if (vue !== undefined) {
    const rest = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => entry[0] !== "vue" && typeof entry[1] === "string"));
    redirect(rest.size > 0 ? `${routes.main.epiceries}?${rest}` : routes.main.epiceries);
  }
  const stores = await catalogRepository.getAllStores();
  const neighborhoods = getStoreNeighborhoods(stores);

  return (
    <EpiceriesListingView
      filters={{
        neighborhood: parseStoreListingNeighborhood(quartier, neighborhoods),
        openNow: parseStoreListingToggle(ouvert),
        activePromosOnly: parseStoreListingToggle(promos),
        origins: parseStoreListingOrigins(origine, getStoreOrigins(stores)),
        services: parseStoreListingServices(service),
      }}
      sort={parseStoreListingSort(tri)}
    />
  );
}

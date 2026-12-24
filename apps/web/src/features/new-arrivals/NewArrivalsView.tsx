"use client";

import {
  assembleNewArrivalBlocks,
  countNewArrivalsByCategory,
  filterNewArrivalSectionsByCategory,
  type NewArrivalCategory,
} from "@/src/domain/new-arrival";
import { useNearbyStores } from "@/src/hooks/useNearbyStores";
import { useNewArrivalSections } from "@/src/hooks/useNewArrivalSections";

import { NewArrivalsTemplate } from "./NewArrivalsTemplate";

export interface NewArrivalsViewProps {
  categories: NewArrivalCategory[];
  activeCategorySlug: string;
}

/**
 * Thin container: wires the sections query, keeps the shops within the
 * header's radius of the visitor's place (`useNearbyStores`, same rule as the
 * home), filters by category and assembles the typed block list, then hands
 * it to the pure `NewArrivalsTemplate` — same shape as `StoreDealsView`.
 */
export function NewArrivalsView({ categories, activeCategorySlug }: NewArrivalsViewProps) {
  const { sections: allSections, isLoading: sectionsLoading, isError: sectionsError, refetch } = useNewArrivalSections();
  const nearbyStores = useNearbyStores();

  const isLoading = sectionsLoading || nearbyStores.isLoading;
  const isError = sectionsError || nearbyStores.isError;
  // A combined section can span a far shop: keep only the nearby shops and their products.
  const sections = allSections
    .map((section) => ({
      ...section,
      stores: section.stores.filter((store) => nearbyStores.bySlug.has(store.slug)),
      products: section.products.filter((product) => nearbyStores.bySlug.has(product.storeSlug)),
    }))
    .filter((section) => section.stores.length > 0);
  const filteredSections = filterNewArrivalSectionsByCategory(sections, activeCategorySlug);
  const blocks = assembleNewArrivalBlocks(filteredSections);
  const totalCount = sections.flatMap((section) => section.products).length;

  return (
    <NewArrivalsTemplate
      blocks={blocks}
      categories={categories}
      activeCategorySlug={activeCategorySlug}
      totalCount={totalCount}
      categoryCounts={countNewArrivalsByCategory(sections)}
      place={nearbyStores.place}
      radiusKm={nearbyStores.radiusKm}
      noShopNearby={!isLoading && !isError && nearbyStores.nearby.length === 0}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
    />
  );
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { parseSearchFilters, type SearchSortOption } from "@/src/domain/search";
import { formatSearchArea } from "@/src/domain/user-location";
import { useSearchResults } from "@/src/hooks/useSearchResults";
import { useUserLocationState } from "@/src/lib/location/location.store";
import { routes } from "@/src/lib/routing/routes";

import type { SearchFilterBarOverrides } from "./SearchFilterBar";
import { SearchResultsTemplate } from "./SearchResultsTemplate";

export interface SearchResultsViewProps {
  query: string;
}

interface FilterOverrides extends SearchFilterBarOverrides {
  sort?: SearchSortOption;
}

/**
 * Thin container: reads filters from the URL (`useSearchParams`), wires
 * `useSearchResults`, and hands the resolved view model to the pure
 * `SearchResultsTemplate` (same split as `StoreCatalogView`/`FavoritesView`).
 * Every filter/sort change is a real navigation (`buildHref`/`router.push`),
 * never client-only state — the URL stays the single source of truth, so a
 * refresh lands on the exact same results.
 */
export function SearchResultsView({ query }: SearchResultsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = parseSearchFilters({
    promo: searchParams.get("promo") ?? undefined,
    epicerie: searchParams.get("epicerie") ?? undefined,
    tri: searchParams.get("tri") ?? undefined,
  });

  const { summary, isLoading, isError, refetch } = useSearchResults(query, filters);
  const { place, radiusKm } = useUserLocationState();

  function buildHref(overrides: FilterOverrides): string {
    const next = {
      promoOnly: overrides.promoOnly ?? filters.promoOnly,
      storeSlug: overrides.storeSlug ?? filters.storeSlug,
      sort: overrides.sort ?? filters.sort,
    };
    const params = new URLSearchParams({ q: query });
    if (next.promoOnly) params.set("promo", "1");
    if (next.storeSlug !== "all") params.set("epicerie", next.storeSlug);
    if (next.sort !== "distance") params.set("tri", next.sort);
    return `${routes.main.search}?${params.toString()}`;
  }

  function handleSortChange(sort: SearchSortOption) {
    router.push(buildHref({ sort }));
  }

  return (
    <SearchResultsTemplate
      query={query}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
      summary={summary}
      filters={filters}
      buildFilterHref={buildHref}
      onSortChange={handleSortChange}
      searchArea={formatSearchArea(place, radiusKm)}
    />
  );
}

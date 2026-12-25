"use client";

import { useRouter } from "next/navigation";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import {
  filterStores,
  formatStoreCountLabel,
  getStoreNeighborhoods,
  getStoreOrigins,
  sortStores,
  storesNear,
  type StoreListingFilters as StoreListingFiltersValue,
  type StoreListingSort,
} from "@/src/domain/store-listing";
import { STORE_SERVICE_FILTERS } from "@/src/domain/store";
import { formatSearchArea } from "@/src/domain/user-location";
import { HomeNetworkCta } from "@/src/features/home/HomeNetworkCta";
import { ExclusiveOrderBanner } from "@/src/features/store-deals/ExclusiveOrderBanner";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";
import { routes } from "@/src/lib/routing/routes";

import { EpiceriesSidebar } from "./EpiceriesSidebar";
import { StoreCardSkeleton } from "./StoreCardSkeleton";
import { StoreListingCard } from "./StoreListingCard";
import { StoreListingFilters } from "./StoreListingFilters";

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4", "skeleton-5", "skeleton-6"];
/** How many origins the left rail offers (Figma lists 5; a few more when the shops carry them). */
const SIDEBAR_ORIGINS_LIMIT = 8;

export interface EpiceriesListingViewProps {
  filters: StoreListingFiltersValue;
  sort: StoreListingSort;
}

/**
 * `/main/epiceries` — the "Voir tout" destination from the home page's
 * store grids and `StoreDealsNavigator`. Every filter/sort/view control is
 * a URL param, never client-only state (same rule `StorePromosView`
 * follows): `app/main/epiceries/page.tsx` parses and validates them server
 * side, this view only pushes new ones and reshapes the list already
 * fetched by `useAllStores`.
 */
export function EpiceriesListingView({ filters, sort }: EpiceriesListingViewProps) {
  const router = useRouter();
  const { stores: allStores, isLoading: storesLoading, isError, refetch } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  // Until the persisted place is read back, show nothing place-specific (no default-city flash).
  const locationHydrated = useUserLocationHydrated();
  const isLoading = storesLoading || !locationHydrated;
  const { favoriteIds: favoriteStoreIds } = useFavorites("store");

  const nearbyStores = storesNear(allStores, place.coordinates, radiusKm);
  const visibleStores = sortStores(filterStores(nearbyStores, filters), sort);
  // The quarters offered are the nearby shops' own (a visitor in Rennes isn't offered Saint-Étienne's); the server list only validates the URL.
  const nearbyNeighborhoods = isLoading ? [] : getStoreNeighborhoods(nearbyStores);
  const noShopNearby = !isLoading && !isError && nearbyStores.length === 0;
  const counts = {
    open: nearbyStores.filter((store) => store.status.kind === "open").length,
    promos: nearbyStores.filter((store) => store.promo).length,
  };

  function navigate(nextFilters: StoreListingFiltersValue, nextSort: StoreListingSort) {
    const search = new URLSearchParams();
    if (nextFilters.neighborhood) search.set("quartier", nextFilters.neighborhood);
    if (nextFilters.openNow) search.set("ouvert", "true");
    if (nextFilters.activePromosOnly) search.set("promos", "true");
    if (nextFilters.origins.length > 0) search.set("origine", nextFilters.origins.join(","));
    if (nextFilters.services.length > 0) search.set("service", nextFilters.services.join(","));
    if (nextSort !== "distance") search.set("tri", nextSort);
    const query = search.toString();
    router.push(query ? `${routes.main.epiceries}?${query}` : routes.main.epiceries, { scroll: false });
  }

  return (
    <div className="mk-square mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10">
      <Breadcrumb
        items={[
          { label: "Accueil", href: routes.main.home },
          ...(!isLoading && place.city ? [{ label: place.city }] : []),
          { label: "Épiceries de la ville & agglomération" },
        ]}
      />

      <div className="mt-3 flex items-start gap-4">
        {/* Out of zone the rail would only count zeros ("0 boutiques ouvertes"). */}
        <div className={`mk-type-native hidden w-[210px] shrink-0 ${noShopNearby ? "" : "lg:block"}`}>
          <EpiceriesSidebar
            filters={filters}
            counts={counts}
            origins={getStoreOrigins(nearbyStores).slice(0, SIDEBAR_ORIGINS_LIMIT)}
            services={STORE_SERVICE_FILTERS}
            onChange={(nextFilters) => navigate(nextFilters, sort)}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {!isLoading && !noShopNearby && <ExclusiveOrderBanner />}

          <div className="mk-type-native flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h1 className="font-heading text-xl leading-7 font-bold text-mk-brown">Toutes les épiceries de la ville et agglomération</h1>
              {!isLoading && counts.promos > 0 && (
                <p className="text-[11px] leading-4 text-mk-muted">
                  {counts.promos === 1 ? "1 boutique en promotion" : `${counts.promos} boutiques en promotion`}
                </p>
              )}
            </div>
            {!isLoading && !noShopNearby && (
              <p className="text-xs leading-[18px] text-mk-muted">
                <span className="font-semibold text-mk-brown">{formatStoreCountLabel(visibleStores.length)}</span> sur{" "}
                {formatStoreCountLabel(nearbyStores.length)} {formatSearchArea(place, radiusKm)}
              </p>
            )}
            <StoreListingFilters
              neighborhoods={nearbyNeighborhoods}
              filters={filters}
              sort={sort}
              togglesClassName="lg:hidden"
              onNeighborhoodChange={(neighborhood) => navigate({ ...filters, neighborhood }, sort)}
              onToggleChange={(key, value) => navigate({ ...filters, [key]: value }, sort)}
              onSortChange={(nextSort) => navigate(filters, nextSort)}
            />
          </div>

          <AsyncSection
            isLoading={isLoading}
            isError={isError}
            onRetry={refetch}
            skeleton={
              <ul role="list" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {SKELETON_KEYS.map((key) => (
                  <li key={key}>
                    <StoreCardSkeleton />
                  </li>
                ))}
              </ul>
            }
          >
            {noShopNearby ? (
              <WaitlistCard place={place} radiusKm={radiusKm} />
            ) : visibleStores.length === 0 ? (
              <EmptyState
                icon="store"
                title="Aucune épicerie ne correspond à ces critères."
                description="Essayez d'élargir votre recherche ou de réinitialiser les filtres."
              />
            ) : (
              <ul role="list" className="mk-type-native grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleStores.map((store, index) => (
                  <li key={store.id}>
                    <StoreListingCard store={store} isFavorite={favoriteStoreIds.has(store.id)} eager={index < 3} />
                  </li>
                ))}
              </ul>
            )}
          </AsyncSection>

          <div className="mk-type-native">
            <HomeNetworkCta />
          </div>
        </div>
      </div>
    </div>
  );
}

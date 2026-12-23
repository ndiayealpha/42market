"use client";

import { useRouter } from "next/navigation";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { StoreMap } from "@/src/components/molecules/StoreMap/StoreMap";
import {
  filterStores,
  formatStoreCountLabel,
  getDeclaredStoreServices,
  getStoreOrigins,
  QUICK_PICKUP_MAX_MINUTES,
  sortStores,
  storesNear,
  type StoreListingFilters as StoreListingFiltersValue,
  type StoreListingSort,
} from "@/src/domain/store-listing";
import { formatSearchArea } from "@/src/domain/user-location";
import { HomeNetworkCta } from "@/src/features/home/HomeNetworkCta";
import { ExclusiveOrderBanner } from "@/src/features/store-deals/ExclusiveOrderBanner";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useUserLocationState } from "@/src/lib/location/location.store";
import { routes } from "@/src/lib/routing/routes";

import { EpiceriesSidebar } from "./EpiceriesSidebar";
import { StoreCardSkeleton } from "./StoreCardSkeleton";
import { StoreListingCard } from "./StoreListingCard";
import { StoreListingFilters, type StoreListingViewMode } from "./StoreListingFilters";

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4", "skeleton-5", "skeleton-6"];
const SAINT_ETIENNE_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("Saint-Étienne, France")}`;
/** How many origins the left rail offers (Figma lists 5; a few more when the shops carry them). */
const SIDEBAR_ORIGINS_LIMIT = 8;

export interface EpiceriesListingViewProps {
  neighborhoods: string[];
  filters: StoreListingFiltersValue;
  sort: StoreListingSort;
  view: StoreListingViewMode;
}

/**
 * `/main/epiceries` — the "Voir tout" destination from the home page's
 * store grids and `StoreDealsNavigator`. Every filter/sort/view control is
 * a URL param, never client-only state (same rule `StorePromosView`
 * follows): `app/main/epiceries/page.tsx` parses and validates them server
 * side, this view only pushes new ones and reshapes the list already
 * fetched by `useAllStores`.
 */
export function EpiceriesListingView({ neighborhoods, filters, sort, view }: EpiceriesListingViewProps) {
  const router = useRouter();
  const { stores: allStores, isLoading, isError, refetch } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  const { favoriteIds: favoriteStoreIds } = useFavorites("store");

  const nearbyStores = storesNear(allStores, place.coordinates, radiusKm);
  const visibleStores = sortStores(filterStores(nearbyStores, filters), sort);
  const noShopNearby = !isLoading && !isError && nearbyStores.length === 0;
  const counts = {
    open: nearbyStores.filter((store) => store.status.kind === "open").length,
    quickPickup: nearbyStores.filter((store) => store.pickupMinutes <= QUICK_PICKUP_MAX_MINUTES).length,
    promos: nearbyStores.filter((store) => store.promo).length,
  };

  function navigate(nextFilters: StoreListingFiltersValue, nextSort: StoreListingSort, nextView: StoreListingViewMode) {
    const search = new URLSearchParams();
    if (nextFilters.neighborhood) search.set("quartier", nextFilters.neighborhood);
    if (nextFilters.openNow) search.set("ouvert", "true");
    if (nextFilters.quickPickup) search.set("retrait", "true");
    if (nextFilters.activePromosOnly) search.set("promos", "true");
    if (nextFilters.origins.length > 0) search.set("origine", nextFilters.origins.join(","));
    if (nextFilters.services.length > 0) search.set("service", nextFilters.services.join(","));
    if (nextSort !== "distance") search.set("tri", nextSort);
    if (nextView !== "grid") search.set("vue", nextView);
    const query = search.toString();
    router.push(query ? `${routes.main.epiceries}?${query}` : routes.main.epiceries, { scroll: false });
  }

  return (
    <div className="mk-square mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10">
      <Breadcrumb
        items={[
          { label: "Accueil", href: routes.main.home },
          ...(place.city ? [{ label: place.city }] : []),
          { label: "Épiceries de la ville & agglomération" },
        ]}
      />

      <div className="mt-3 flex items-start gap-4">
        <div className="mk-type-native hidden w-[210px] shrink-0 lg:block">
          <EpiceriesSidebar
            filters={filters}
            counts={counts}
            origins={getStoreOrigins(nearbyStores).slice(0, SIDEBAR_ORIGINS_LIMIT)}
            services={getDeclaredStoreServices(nearbyStores)}
            onChange={(nextFilters) => navigate(nextFilters, sort, view)}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <ExclusiveOrderBanner />

          <div className="mk-type-native flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h1 className="font-heading text-xl leading-7 font-bold text-mk-brown">Toutes les épiceries de la ville et agglomération</h1>
              {!isLoading && counts.promos > 0 && (
                <p className="text-[11px] leading-4 text-mk-muted">
                  {counts.promos === 1 ? "1 boutique en promotion" : `${counts.promos} boutiques en promotion`}
                </p>
              )}
            </div>
            {!isLoading && (
              <p className="text-xs leading-[18px] text-mk-muted">
                <span className="font-semibold text-mk-brown">{formatStoreCountLabel(visibleStores.length)}</span> sur{" "}
                {formatStoreCountLabel(nearbyStores.length)} {formatSearchArea(place, radiusKm)}
              </p>
            )}
            <StoreListingFilters
              neighborhoods={neighborhoods}
              filters={filters}
              sort={sort}
              view={view}
              togglesClassName="lg:hidden"
              onNeighborhoodChange={(neighborhood) => navigate({ ...filters, neighborhood }, sort, view)}
              onToggleChange={(key, value) => navigate({ ...filters, [key]: value }, sort, view)}
              onSortChange={(nextSort) => navigate(filters, nextSort, view)}
              onViewChange={(nextView) => navigate(filters, sort, nextView)}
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
            {view === "map" ? (
              <StoreMap directionsUrl={SAINT_ETIENNE_DIRECTIONS_URL} caption="Épiceries de Saint-Étienne & Agglomération" />
            ) : noShopNearby ? (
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

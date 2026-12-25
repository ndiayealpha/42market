"use client";

import { useMemo, useState } from "react";


import { type DealFigures, toHomePromoTiles } from "@/src/domain/home-promos";
import {
  DEFAULT_HOME_STORE_FILTERS,
  filterHomeStores,
  HOME_STORES_PAGE_SIZE,
  type HomeStoreFilters,
  matchesQuickFilter,
  readyLabel,
} from "@/src/domain/home-store-filters";
import type { Store } from "@/src/domain/store";
import { sortStores, type StoreListingSort } from "@/src/domain/store-listing";
import { groupStoreOriginsByContinent } from "@/src/domain/store-origins";
import { formatPlaceArea, type UserPlace } from "@/src/domain/user-location";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { useFavoriteCounts } from "@/src/hooks/useFavoriteCounts";
import { useFavorites } from "@/src/hooks/useFavorites";
import type { useHomePromos } from "@/src/hooks/useHomePromos";
import { useNewArrivalSections } from "@/src/hooks/useNewArrivalSections";
import type { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { routes } from "@/src/lib/routing/routes";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import { HomeIntroBanner } from "./HomeIntroBanner";
import { HomeMobileFilters } from "./HomeMobileFilters";
import { HomeNetworkCta } from "./HomeNetworkCta";
import { HomePromoRail } from "./HomePromoRail";
import { HomeRail } from "./HomeRail";
import { HomeRecipesSection } from "./HomeRecipesSection";
import { HomeStoresSection } from "./HomeStoresSection";
import { scrollToVisibleStores } from "./scroll-to-stores";

export interface HomeDesktopProps {
  /** Shops within the visitor's radius, with their real distance. */
  nearbyStores: Store[];
  storesLoading: boolean;
  place: UserPlace;
  radiusKm: number;
  dealFigures: DealFigures | null;
  homePromos: ReturnType<typeof useHomePromos>;
  preorders: ReturnType<typeof usePreorderCampaigns>;
}

/**
 * The Figma home ("Parcours utilisateur 16.12.2026"), on every screen size:
 * the left rail (shortcuts, origins, services — filter chips below 1024px)
 * beside the intro banner, the promo tiles, the stores grid, the recipes and
 * the network banner. Every figure is real; a section without data disappears.
 */
export function HomeDesktop({ nearbyStores, storesLoading, place, radiusKm, dealFigures, homePromos, preorders }: HomeDesktopProps) {
  const rules = usePlatformRules();
  const { favoriteIds } = useFavorites("store");
  const favoriteCounts = useFavoriteCounts();
  const newArrivals = useNewArrivalSections();
  const [filters, setFilters] = useState<HomeStoreFilters>(DEFAULT_HOME_STORE_FILTERS);
  const [sort, setSort] = useState<StoreListingSort>("distance");
  const [visibleCount, setVisibleCount] = useState(HOME_STORES_PAGE_SIZE);
  const promoSettings = homePromos.data?.settings;
  const promoTiles = toHomePromoTiles(homePromos.data?.promos ?? [], dealFigures);

  const origins = useMemo(() => groupStoreOriginsByContinent(nearbyStores), [nearbyStores]);
  const shown = useMemo(() => sortStores(filterHomeStores(nearbyStores, filters), sort), [nearbyStores, filters, sort]);
  const noShopNearby = !storesLoading && nearbyStores.length === 0;
  // Counted on the shops within reach only, like every other figure of the rail.
  const nearbySlugs = useMemo(() => new Set(nearbyStores.map((store) => store.id)), [nearbyStores]);
  const nearbyNewProducts = newArrivals.sections
    .flatMap((section) => section.products)
    .filter((product) => nearbySlugs.has(product.storeSlug)).length;

  function changeFilters(next: HomeStoreFilters) {
    setFilters(next);
    setVisibleCount(HOME_STORES_PAGE_SIZE);
  }

  return (
    <div className="flex items-start gap-4">
      <div className="mk-type-native hidden w-[210px] shrink-0 lg:block">
        <HomeRail
          filters={filters}
          onChange={changeFilters}
          counts={{
            all: nearbyStores.length,
            open: nearbyStores.filter((store) => matchesQuickFilter(store, "open")).length,
            promos: nearbyStores.filter((store) => matchesQuickFilter(store, "promos")).length,
            newProducts: newArrivals.isLoading || storesLoading ? null : nearbyNewProducts,
            favorites: favoriteCounts.isLoading ? null : favoriteCounts.counts.products + favoriteCounts.counts.stores + favoriteCounts.counts.recipes,
          }}
          origins={origins}
          newArrivalsHref={routes.main.newArrivals}
          favoritesHref={routes.main.favorites}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="mk-type-native">
          <HomeIntroBanner
            readyLabel={readyLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes)}
            onOrder={scrollToVisibleStores}
            outOfArea={noShopNearby ? { areaLabel: formatPlaceArea(place) } : undefined}
            pending={storesLoading}
          />
        </div>

        {/* Configured in the admin space; switched off, failing to load or with no block for this visitor = no rail at all (the national campaigns stay, even away from any shop). */}
        {(homePromos.isLoading || (promoSettings?.enabled && promoTiles.length > 0)) && (
          // Below 1024px the same tiles, shrunk so the rail doesn't fill the phone screen.
          <div className="mk-type-native max-lg:[zoom:0.8]">
            <HomePromoRail
              title={promoSettings?.title ?? "Offres en cours & Arrivages"}
              items={promoTiles}
              loading={homePromos.isLoading}
              autoScroll={
                promoSettings
                  ? { enabled: promoSettings.autoScroll, speedPxPerSecond: promoSettings.speedPxPerSecond, pauseOnHover: promoSettings.pauseOnHover }
                  : undefined
              }
            />
          </div>
        )}

        {noShopNearby ? (
          <div id="nearby-stores" className="scroll-mt-28">
            <WaitlistCard place={place} radiusKm={radiusKm} />
          </div>
        ) : (
          <div className="mk-type-native flex flex-col gap-3">
            {/* Below 1024px the left rail's filters, as chips + a bottom sheet (same state). */}
            <div className="lg:hidden">
              <HomeMobileFilters
                filters={filters}
                onChange={changeFilters}
                counts={{
                  all: nearbyStores.length,
                  open: nearbyStores.filter((store) => matchesQuickFilter(store, "open")).length,
                  promos: nearbyStores.filter((store) => matchesQuickFilter(store, "promos")).length,
                }}
                origins={origins}
                      newArrivalsHref={routes.main.newArrivals}
                resultCount={shown.length}
              />
            </div>
            <HomeStoresSection
              stores={shown}
              isLoading={storesLoading}
              favoriteIds={favoriteIds}
              sort={sort}
              onSortChange={(value) => {
                setSort(value);
                setVisibleCount(HOME_STORES_PAGE_SIZE);
              }}
              visibleCount={visibleCount}
              onShowMore={() => setVisibleCount((count) => count + HOME_STORES_PAGE_SIZE)}
              onResetFilters={() => changeFilters(DEFAULT_HOME_STORE_FILTERS)}
            />
          </div>
        )}

        {/* Not in the mockup: only there while a preorder campaign runs. Keeps the journey's scale (globals.scss "mk-type"). */}
        <PreordersSection campaigns={preorders.campaigns} isLoading={preorders.isLoading} />

        <div className="mk-type-native flex flex-col gap-5">
          {/* The recipes' "Voir le panier" fills a basket at a partner shop: hidden while none is within reach. */}
          {!noShopNearby && <HomeRecipesSection />}
          <HomeNetworkCta />
        </div>
      </div>
    </div>
  );
}

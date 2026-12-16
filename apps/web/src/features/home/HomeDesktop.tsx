"use client";

import { useMemo, useState } from "react";

import type { MerchantServiceDto } from "@42markets/contracts";

import { type DealFigures, toHomePromoTiles } from "@/src/domain/home-promos";
import {
  clickCollectLabel,
  DEFAULT_HOME_STORE_FILTERS,
  filterHomeStores,
  HOME_STORES_PAGE_SIZE,
  type HomeStoreFilters,
  matchesQuickFilter,
  topStoreOrigins,
} from "@/src/domain/home-store-filters";
import type { Store } from "@/src/domain/store";
import { sortStores, type StoreListingSort } from "@/src/domain/store-listing";
import type { UserPlace } from "@/src/domain/user-location";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { useFavoriteCounts } from "@/src/hooks/useFavoriteCounts";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useHomePromos } from "@/src/hooks/useHomePromos";
import { useNewArrivalSections } from "@/src/hooks/useNewArrivalSections";
import type { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { routes } from "@/src/lib/routing/routes";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import { HomeNetworkCta } from "./HomeNetworkCta";
import { HomePromoRail } from "./HomePromoRail";
import { HomeRail } from "./HomeRail";
import { HomeRecipesSection } from "./HomeRecipesSection";
import { HomeStoresSection } from "./HomeStoresSection";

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

/** The Figma home (≥1024px): left rail + promo tiles, stores grid, recipes, network banner. */
export function HomeDesktop({ nearbyStores, storesLoading, place, radiusKm, dealFigures, homePromos, preorders }: HomeDesktopProps) {
  const rules = usePlatformRules();
  const { favoriteIds } = useFavorites("store");
  const favoriteCounts = useFavoriteCounts();
  const newArrivals = useNewArrivalSections();
  const [filters, setFilters] = useState<HomeStoreFilters>(DEFAULT_HOME_STORE_FILTERS);
  const [sort, setSort] = useState<StoreListingSort>("distance");
  const [visibleCount, setVisibleCount] = useState(HOME_STORES_PAGE_SIZE);
  const promoSettings = homePromos.data?.settings;

  const origins = useMemo(() => topStoreOrigins(nearbyStores), [nearbyStores]);
  const declaredServices = useMemo(
    () => Array.from(new Set(nearbyStores.flatMap((store) => store.services ?? []))) as MerchantServiceDto[],
    [nearbyStores]
  );
  const shown = useMemo(() => sortStores(filterHomeStores(nearbyStores, filters), sort), [nearbyStores, filters, sort]);
  const noShopNearby = !storesLoading && nearbyStores.length === 0;

  function changeFilters(next: HomeStoreFilters) {
    setFilters(next);
    setVisibleCount(HOME_STORES_PAGE_SIZE);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] items-start gap-4 px-4 pt-3 pb-10">
      <div className="mk-type-native w-[210px] shrink-0">
        <HomeRail
          filters={filters}
          onChange={changeFilters}
          counts={{
            all: nearbyStores.length,
            open: nearbyStores.filter((store) => matchesQuickFilter(store, "open")).length,
            promos: nearbyStores.filter((store) => matchesQuickFilter(store, "promos")).length,
            newProducts: newArrivals.isLoading ? null : newArrivals.sections.reduce((sum, section) => sum + section.products.length, 0),
            favorites: favoriteCounts.isLoading ? null : favoriteCounts.counts.products + favoriteCounts.counts.stores + favoriteCounts.counts.recipes,
          }}
          origins={origins}
          clickCollectLabel={clickCollectLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes)}
          declaredServices={declaredServices}
          newArrivalsHref={routes.main.newArrivals}
          favoritesHref={routes.main.favorites}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {/* Configured in the admin space; switched off (or failing to load) = no rail at all. */}
        {(homePromos.isLoading || promoSettings?.enabled) && (
          <div className="mk-type-native">
            <HomePromoRail
              title={promoSettings?.title ?? "Offres en cours & Arrivages"}
              items={toHomePromoTiles(homePromos.data?.promos ?? [], dealFigures)}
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
          <WaitlistCard place={place} radiusKm={radiusKm} />
        ) : (
          <div className="mk-type-native">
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

        <PreordersSection campaigns={preorders.campaigns} isLoading={preorders.isLoading} />

        {/* Figma sections keep their own sizes; the older blocks above (waitlist, preorders) follow the journey's scale (globals.scss "mk-type"). */}
        <div className="mk-type-native flex flex-col gap-5">
          <HomeRecipesSection />
          <HomeNetworkCta />
        </div>
      </div>
    </div>
  );
}

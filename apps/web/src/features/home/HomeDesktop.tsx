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
  storeSlugsOf,
  topStoreOrigins,
} from "@/src/domain/home-store-filters";
import type { Store } from "@/src/domain/store";
import { sortStores, type StoreListingSort } from "@/src/domain/store-listing";
import type { UserPlace } from "@/src/domain/user-location";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { useFavorites } from "@/src/hooks/useFavorites";
import type { useHomePromos } from "@/src/hooks/useHomePromos";
import type { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { routes } from "@/src/lib/routing/routes";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import { HomeHowItWorks } from "./HomeHowItWorks";
import { HomeNetworkCta } from "./HomeNetworkCta";
import { HomeProductRail } from "./HomeProductRail";
import { HomePromoRail } from "./HomePromoRail";
import { HomeRecipesSection } from "./HomeRecipesSection";
import { HomeStoreFilterBar } from "./HomeStoreFilterBar";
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

/**
 * The home from 1024px, full width (the filters moved from the old left rail
 * to chips above the stores): the promo banners, real products from the shops
 * around, the shops themselves, then how it works, recipes and the network.
 * Every section comes from real data and disappears when it has nothing.
 */
export function HomeDesktop({ nearbyStores, storesLoading, place, radiusKm, dealFigures, homePromos, preorders }: HomeDesktopProps) {
  const rules = usePlatformRules();
  const { favoriteIds } = useFavorites("store");
  const [filters, setFilters] = useState<HomeStoreFilters>(DEFAULT_HOME_STORE_FILTERS);
  const [sort, setSort] = useState<StoreListingSort>("distance");
  const [visibleCount, setVisibleCount] = useState(HOME_STORES_PAGE_SIZE);
  const promoSettings = homePromos.data?.settings;

  const origins = useMemo(() => topStoreOrigins(nearbyStores), [nearbyStores]);
  const declaredServices = useMemo(
    () => Array.from(new Set(nearbyStores.flatMap((store) => store.services ?? []))) as MerchantServiceDto[],
    [nearbyStores]
  );
  const storeSlugs = useMemo(() => storeSlugsOf(nearbyStores), [nearbyStores]);
  const shown = useMemo(() => sortStores(filterHomeStores(nearbyStores, filters), sort), [nearbyStores, filters, sort]);
  const noShopNearby = !storesLoading && nearbyStores.length === 0;

  function changeFilters(next: HomeStoreFilters) {
    setFilters(next);
    setVisibleCount(HOME_STORES_PAGE_SIZE);
  }

  return (
    <div className="flex flex-col gap-8">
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
        <div id="nearby-stores" className="scroll-mt-28">
          <WaitlistCard place={place} radiusKm={radiusKm} />
        </div>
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
            toolbar={
              !storesLoading && (
                <HomeStoreFilterBar
                  filters={filters}
                  onChange={changeFilters}
                  counts={{
                    all: nearbyStores.length,
                    open: nearbyStores.filter((store) => matchesQuickFilter(store, "open")).length,
                    promos: nearbyStores.filter((store) => matchesQuickFilter(store, "promos")).length,
                  }}
                  origins={origins}
                  clickCollectLabel={clickCollectLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes)}
                  declaredServices={declaredServices}
                />
              )
            }
          />
        </div>
      )}

      <HomeProductRail
        kind="promo"
        title="Les promos du moment"
        subtitle="Prix barrés en cours dans les épiceries près de vous."
        icon="/figma/home/rail-promos.svg"
        storeSlugs={storeSlugs}
        seeAll={{ href: routes.main.bonsPlans, label: "Tous les bons plans" }}
      />
      <HomeProductRail
        kind="best"
        title="Les plus commandés près de chez vous"
        subtitle="Les produits que les clients de vos épiceries achètent le plus."
        icon="/figma/home/rail-best-sellers.svg"
        storeSlugs={storeSlugs}
      />
      {/* Between two product rows, so the shelves don't run into each other. */}
      <HomeHowItWorks />
      <HomeProductRail
        kind="new"
        title="Tout juste arrivés"
        subtitle="Ajoutés ces 14 derniers jours par vos épiciers."
        icon="/figma/home/rail-new.svg"
        storeSlugs={storeSlugs}
        seeAll={{ href: routes.main.newArrivals, label: "Tous les arrivages" }}
      />

      {/* The older preorders block keeps the journey's scale (globals.scss "mk-type"). */}
      <PreordersSection campaigns={preorders.campaigns} isLoading={preorders.isLoading} />

      <div className="mk-type-native flex flex-col gap-8">
        <HomeRecipesSection />
        <HomeNetworkCta />
      </div>
    </div>
  );
}

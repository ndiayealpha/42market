"use client";

import { useState } from "react";

import type { MerchantServiceDto } from "@42markets/contracts";

import { InfoBubble } from "@/src/components/molecules/InfoBubble/InfoBubble";
import { CountdownBar } from "@/src/components/organisms/CountdownBar/CountdownBar";
import { toHomePromoTiles } from "@/src/domain/home-promos";
import { FEATURE_FLAGS } from "@/src/config/feature-flags";
import { formatSearchArea } from "@/src/domain/user-location";
import { sortStores, storesNear } from "@/src/domain/store-listing";
import { StoreGridSection } from "@/src/features/stores/StoreGridSection";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { RecipesSection } from "@/src/features/recipes/RecipesSection";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useHomePromos } from "@/src/hooks/useHomePromos";
import { useStoreDeals } from "@/src/hooks/useStoreDeals";
import { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { useUserLocationState } from "@/src/lib/location/location.store";
import { routes } from "@/src/lib/routing/routes";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { HomeDesktop } from "@/src/features/home/HomeDesktop";
import { scrollToVisibleStores } from "@/src/features/home/scroll-to-stores";
import { HomeWelcomeModal } from "@/src/features/home/HomeWelcomeModal";
import { HomeHowItWorks } from "@/src/features/home/HomeHowItWorks";
import { HomeProductRail } from "@/src/features/home/HomeProductRail";
import { HomePromoRail } from "@/src/features/home/HomePromoRail";
import { HomeMobileFilters } from "@/src/features/home/HomeMobileFilters";
import {
  clickCollectLabel,
  DEFAULT_HOME_STORE_FILTERS,
  filterHomeStores,
  type HomeStoreFilters,
  matchesQuickFilter,
  storeSlugsOf,
  topStoreOrigins,
} from "@/src/domain/home-store-filters";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

/** "15–20 min": from express preparation to the standard lead time (platform rules). */
function readyLabel(expressReadyMinutes: number, pickupLeadMinutes: number): string {
  const low = Math.min(expressReadyMinutes, pickupLeadMinutes);
  const high = Math.max(expressReadyMinutes, pickupLeadMinutes);
  return low === high ? `${low} min` : `${low}–${high} min`;
}

export function DashboardView({ title }: { title: string }) {
  const { stores, isLoading: storesLoading } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  const preorders = usePreorderCampaigns();
  const deals = useStoreDeals();
  const homePromos = useHomePromos();
  const promoSettings = homePromos.data?.settings;
  // Real figures only: how many products are on promotion right now, and the best real discount.
  const dealFigures = deals.isLoading
    ? null
    : {
        promoCount: deals.stores.reduce((sum, store) => sum + store.promoCount, 0),
        maxDiscountPercent: deals.stores.reduce((max, store) => Math.max(max, store.maxDiscountPercent), 0),
      };

  // Real distances from the visitor's chosen place (header picker), within their radius.
  const sortedStores = sortStores(storesNear(stores, place.coordinates, radiusKm), "distance");
  const storeSlugs = storeSlugsOf(sortedStores);
  // Below 1024px: the desktop filter bar as chips + a bottom sheet (HomeDesktop keeps its own state).
  const rules = usePlatformRules();
  const [mobileFilters, setMobileFilters] = useState<HomeStoreFilters>(DEFAULT_HOME_STORE_FILTERS);
  const filteredStores = filterHomeStores(sortedStores, mobileFilters);
  const declaredServices = Array.from(new Set(sortedStores.flatMap((store) => store.services ?? []))) as MerchantServiceDto[];
  const noShopNearby = !storesLoading && sortedStores.length === 0;

  return (
    // The home is on white (the rest of the site keeps its warm background): the photos and illustrations carry the color.
    <div className="mk-rounded bg-white">
      <HomeWelcomeModal readyLabel={readyLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes)} onDiscover={scrollToVisibleStores} />
      {FEATURE_FLAGS.countdownEnabled && (
        <div className="px-3 sm:px-4">
          <CountdownBar className="mx-auto w-full sm:w-1/2" />
        </div>
      )}

      {/* No hero: the welcome modal introduces the service on a first visit; the title stays for screen readers and search engines. */}
      <h1 className="sr-only">{title}</h1>

      <div>
        {/* ≥1024px: the full-width home. Below, the mobile home keeps its own cards and filters. */}
        <div className="mx-auto hidden w-full max-w-[1440px] px-10 pt-8 pb-14 lg:block">
          <HomeDesktop
            nearbyStores={sortedStores}
            storesLoading={storesLoading}
            place={place}
            radiusKm={radiusKm}
            dealFigures={dealFigures}
            homePromos={homePromos}
            preorders={preorders}
          />
        </div>
      </div>

      <div className="lg:hidden">
        {/* Configured in the admin space; switched off (or failing to load) = no section at all, no gap. */}
        {(homePromos.isLoading || promoSettings?.enabled) && (
          <section className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6">
            {/* The desktop tiles (same designs), shrunk so the rail doesn't fill the phone screen; no heading, as on desktop. */}
            <div className="mk-type-native">
              <HomePromoRail
                title={promoSettings?.title ?? "Offres en cours & Arrivages"}
                items={toHomePromoTiles(homePromos.data?.promos ?? [], dealFigures)}
                loading={homePromos.isLoading}
                scale={0.8}
                autoScroll={
                  promoSettings
                    ? { enabled: promoSettings.autoScroll, speedPxPerSecond: promoSettings.speedPxPerSecond, pauseOnHover: promoSettings.pauseOnHover }
                    : undefined
                }
              />
            </div>
          </section>
        )}

        <div className="mx-auto max-w-[1280px] space-y-10 px-4 pt-6 pb-12 sm:px-6 xl:px-0">
          {noShopNearby ? (
            <div id="nearby-stores" className="scroll-mt-24">
              <WaitlistCard place={place} radiusKm={radiusKm} />
            </div>
          ) : (
            <StoreGridSection
              id="nearby-stores"
              title="Épiceries près de vous"
              action={
                <InfoBubble label="Comment cette liste est établie">
                  <p>
                    Épiceries {formatSearchArea(place, radiusKm)}, <strong>classées par distance la plus courte</strong>.
                  </p>
                  <p className="mt-1 text-white/75">Changez de lieu ou de rayon en haut de la page.</p>
                </InfoBubble>
              }
              stores={filteredStores}
              isLoading={storesLoading}
              emptyMessage={
                filteredStores.length === sortedStores.length ? "Aucune épicerie à afficher pour l'instant." : "Aucune épicerie ne correspond à ces filtres."
              }
              twoPerRowOnPhone
              pageSize={6}
              toolbar={
                <HomeMobileFilters
                  filters={mobileFilters}
                  onChange={setMobileFilters}
                  counts={{
                    all: sortedStores.length,
                    open: sortedStores.filter((store) => matchesQuickFilter(store, "open")).length,
                    promos: sortedStores.filter((store) => matchesQuickFilter(store, "promos")).length,
                  }}
                  origins={topStoreOrigins(sortedStores)}
                  clickCollectLabel={clickCollectLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes)}
                  declaredServices={declaredServices}
                  newArrivalsHref={routes.main.newArrivals}
                  resultCount={filteredStores.length}
                />
              }
            />
          )}

          <HomeProductRail
            kind="promo"
            title="Les promos du moment"
            subtitle="Prix barrés en cours près de chez vous."
            storeSlugs={storeSlugs}
            seeAll={{ href: routes.main.bonsPlans, label: "Tout voir" }}
          />
          <HomeProductRail kind="best" title="Les plus commandés" subtitle="Ce que les clients de vos épiceries achètent le plus." storeSlugs={storeSlugs} />
          {/* Between two product rows, so the shelves don't run into each other. */}
          <HomeHowItWorks />
          <HomeProductRail
            kind="new"
            title="Tout juste arrivés"
            subtitle="Ajoutés ces 14 derniers jours."
            storeSlugs={storeSlugs}
            seeAll={{ href: routes.main.newArrivals, label: "Tout voir" }}
          />

          <PreordersSection campaigns={preorders.campaigns} isLoading={preorders.isLoading} />

          <RecipesSection />
        </div>
      </div>
    </div>
  );
}

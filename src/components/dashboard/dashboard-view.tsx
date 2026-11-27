"use client";

import { Button } from "@/src/components/atoms/Button/Button";
import { CountdownBar } from "@/src/components/organisms/CountdownBar/CountdownBar";
import { PromoSection } from "@/src/components/organisms/PromoSection/PromoSection";
import { PROMO_ITEMS, PROMO_SECTION_CONTENT } from "@/src/components/organisms/PromoSection/PromoSection.data";
import { FEATURE_FLAGS } from "@/src/config/feature-flags";
import { DEFAULT_CITY } from "@/src/domain/user-location";
import { filterStoresByCity, sortStores, withComputedDistance } from "@/src/domain/store-listing";
import { StoreGridSection } from "@/src/features/stores/StoreGridSection";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { RecipesSection } from "@/src/features/recipes/RecipesSection";
import { useAllStores } from "@/src/hooks/useAllStores";
import { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { useUserGeolocation } from "@/src/hooks/useUserGeolocation";
import { useUserLocationState } from "@/src/lib/location/location.store";

export function DashboardView() {
  const { stores, isLoading: storesLoading } = useAllStores();
  const { coordinates, status: geolocationStatus } = useUserGeolocation();
  const { city } = useUserLocationState();
  const preorders = usePreorderCampaigns();

  const sortedStores = sortStores(withComputedDistance(filterStoresByCity(stores, city), coordinates), "distance");
  // Not just "error"/"unsupported": the server has no `navigator` at all, so it always
  // renders as if geolocation were unsupported — matching that on the client's first
  // render too (i.e. "loading" also counts as fallback) avoids a hydration mismatch
  // (found live-testing the city picker, pre-existing, unrelated to it).
  const usesFallbackDistance = geolocationStatus !== "success";
  const emptyMessage =
    city === DEFAULT_CITY
      ? "Aucune épicerie à afficher pour l'instant."
      : `Aucune épicerie 42 Markets à ${city} pour l'instant — le réseau n'est disponible qu'à ${DEFAULT_CITY} actuellement.`;

  return (
    <>
      {FEATURE_FLAGS.countdownEnabled && (
        <div className="px-3 sm:px-4">
          <CountdownBar className="mx-auto w-full sm:w-1/2" />
        </div>
      )}

      <PromoSection
        title={PROMO_SECTION_CONTENT.title}
        totalCount={PROMO_SECTION_CONTENT.totalCount}
        seeAll={PROMO_SECTION_CONTENT.seeAll}
        items={PROMO_ITEMS}
        containerClassName="mx-auto max-w-[1280px] px-4 sm:px-6 xl:px-0"
      />

      <div className="mx-auto max-w-[1280px] space-y-12 px-4 pt-6 pb-12 sm:px-6 xl:px-0">
        <StoreGridSection
          id="nearby-stores"
          title="Épiceries près de vous"
          subtitle={usesFallbackDistance ? "Distances estimées — partagez votre position pour un tri plus précis." : undefined}
          action={
            <Button variant="soft" aria-haspopup="listbox">
              <span className="font-semibold text-ink-muted">Classé par : </span>
              <span className="font-bold text-foreground-strong">Distance la plus courte</span>
            </Button>
          }
          stores={sortedStores}
          isLoading={storesLoading}
          emptyMessage={emptyMessage}
        />

        <PreordersSection campaigns={preorders.campaigns} isLoading={preorders.isLoading} />

        <RecipesSection />
      </div>
    </>
  );
}

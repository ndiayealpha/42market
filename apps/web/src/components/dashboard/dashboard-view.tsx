"use client";

import { CountdownBar } from "@/src/components/organisms/CountdownBar/CountdownBar";
import { PromoSection } from "@/src/components/organisms/PromoSection/PromoSection";
import { PROMO_ITEMS, PROMO_SECTION_CONTENT, withLiveDealFigures } from "@/src/components/organisms/PromoSection/PromoSection.data";
import { FEATURE_FLAGS } from "@/src/config/feature-flags";
import { formatSearchArea } from "@/src/domain/user-location";
import { sortStores, storesNear } from "@/src/domain/store-listing";
import { StoreGridSection } from "@/src/features/stores/StoreGridSection";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { RecipesSection } from "@/src/features/recipes/RecipesSection";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useStoreDeals } from "@/src/hooks/useStoreDeals";
import { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { useUserLocationState } from "@/src/lib/location/location.store";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";

export function DashboardView() {
  const { stores, isLoading: storesLoading } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  const preorders = usePreorderCampaigns();
  const deals = useStoreDeals();
  // Real figures only: how many products are on promotion right now, and the best real discount.
  const dealFigures = deals.isLoading
    ? null
    : {
        promoCount: deals.stores.reduce((sum, store) => sum + store.promoCount, 0),
        maxDiscountPercent: deals.stores.reduce((max, store) => Math.max(max, store.maxDiscountPercent), 0),
      };

  // Real distances from the visitor's chosen place (header picker), within their radius.
  const sortedStores = sortStores(storesNear(stores, place.coordinates, radiusKm), "distance");
  const noShopNearby = !storesLoading && sortedStores.length === 0;

  return (
    <>
      {FEATURE_FLAGS.countdownEnabled && (
        <div className="px-3 sm:px-4">
          <CountdownBar className="mx-auto w-full sm:w-1/2" />
        </div>
      )}

      <PromoSection
        title={PROMO_SECTION_CONTENT.title}
        totalCount={dealFigures?.promoCount ?? 0}
        seeAll={PROMO_SECTION_CONTENT.seeAll}
        items={withLiveDealFigures(PROMO_ITEMS, dealFigures)}
        containerClassName="mx-auto max-w-[1280px] px-4 sm:px-6 xl:px-0"
      />

      <div className="mx-auto max-w-[1280px] space-y-12 px-4 pt-6 pb-12 sm:px-6 xl:px-0">
        {noShopNearby ? (
          <WaitlistCard place={place} radiusKm={radiusKm} />
        ) : (
          <StoreGridSection
            id="nearby-stores"
            title="Épiceries près de vous"
            subtitle={`Épiceries ${formatSearchArea(place, radiusKm)} — changez de lieu ou de rayon en haut de la page.`}
            action={
              <p className="text-sm">
                <span className="font-semibold text-ink-muted">Classées par : </span>
                <span className="font-bold text-foreground-strong">distance la plus courte</span>
              </p>
            }
            stores={sortedStores}
            isLoading={storesLoading}
            emptyMessage="Aucune épicerie à afficher pour l'instant."
          />
        )}

        <PreordersSection campaigns={preorders.campaigns} isLoading={preorders.isLoading} />

        <RecipesSection />
      </div>
    </>
  );
}

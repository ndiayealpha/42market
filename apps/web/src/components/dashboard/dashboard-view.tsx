"use client";

import { MAX_SHOPS_PER_FIGURES_QUERY } from "@42markets/contracts";

import { CountdownBar } from "@/src/components/organisms/CountdownBar/CountdownBar";
import { FEATURE_FLAGS } from "@/src/config/feature-flags";
import { storeSlugsOf } from "@/src/domain/home-store-filters";
import { sortStores, storesNear } from "@/src/domain/store-listing";
import { HomeDesktop } from "@/src/features/home/HomeDesktop";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useHomePromos } from "@/src/hooks/useHomePromos";
import { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { usePromotionFigures } from "@/src/hooks/usePromotionFigures";
import { useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";

export function DashboardView({ title }: { title: string }) {
  const { stores, isLoading: allStoresLoading } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  // Loading until the persisted place is read back: no default-city shops, waitlist or "Commandez maintenant" flash.
  const locationHydrated = useUserLocationHydrated();
  const storesLoading = allStoresLoading || !locationHydrated;
  const preorders = usePreorderCampaigns();
  const homePromos = useHomePromos();
  // Real distances from the visitor's chosen place (header picker), within their radius.
  const sortedStores = sortStores(storesNear(stores, place.coordinates, radiusKm), "distance");
  const storeSlugs = storeSlugsOf(sortedStores);
  // Real figures only, for the shops within reach ("dans vos épiceries"): how many products are on promotion right now, and the best real discount — computed in SQL (no product rows), nearest shops first within the API cap.
  const nearbyFigures = usePromotionFigures(storeSlugs.slice(0, MAX_SHOPS_PER_FIGURES_QUERY), { enabled: !storesLoading });
  const dealFigures =
    storesLoading || nearbyFigures.isLoading
      ? null
      : { promoCount: nearbyFigures.promoCount, maxDiscountPercent: nearbyFigures.maxDiscountPercent };

  return (
    // The home is on white (the rest of the site keeps its warm background): the photos and illustrations carry the color.
    <div className="mk-rounded bg-white">
      {FEATURE_FLAGS.countdownEnabled && (
        <div className="px-3 sm:px-4">
          <CountdownBar className="mx-auto w-full sm:w-1/2" />
        </div>
      )}

      {/* No visible title: the desktop banner introduces the service; the title stays for screen readers and search engines. */}
      <h1 className="sr-only">{title}</h1>

      {/* The Figma home on every screen size (filters as chips below 1024px). */}
      <div className="mk-square mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10">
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
  );
}

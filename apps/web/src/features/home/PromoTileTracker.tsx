"use client";

import { type ReactNode, useEffect, useRef } from "react";

import { homePromoPosition } from "@/src/domain/home-promos";
import { useUserLocationState } from "@/src/lib/location/location.store";
import { homePromoEvents, watchImpression } from "@/src/services/home-promo-events";

/**
 * Measures one public tile: an impression once it has been ≥ 50 % visible for
 * a second (once per block per page), a click when its link is followed. Not
 * used in the admin preview. Reports go out in batches, off the click's path.
 */
export function PromoTileTracker({ promoId, children }: { promoId: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { place } = useUserLocationState();
  const position = homePromoPosition(place.coordinates);
  const lat = position?.lat;
  const lng = position?.lng;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const at = lat !== undefined && lng !== undefined ? { lat, lng } : null;
    return watchImpression(element, () => homePromoEvents().impression(promoId, at));
  }, [promoId, lat, lng]);

  return (
    <div
      ref={ref}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) homePromoEvents().click(promoId, position);
      }}
    >
      {children}
    </div>
  );
}

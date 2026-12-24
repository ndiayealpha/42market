"use client";

import { readyLabel } from "@/src/domain/home-store-filters";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

/**
 * "15–20 min": how soon an order is usually ready, from the platform rules
 * (express preparation → standard lead time). The one pickup delay shown on
 * every shop card, chip and banner, so no page says "15 min" while another
 * says "15-30 min".
 */
export function usePickupTime(): string {
  const rules = usePlatformRules();
  return readyLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes);
}

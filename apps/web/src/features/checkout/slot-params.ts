import { PICKUP_RULES } from "@42markets/contracts";

import type { PickupSlot } from "@/src/domain/checkout";
import { buildPickupSlots } from "@/src/domain/checkout";
import type { StoreDetail } from "@/src/domain/store-detail";

import { buildDayWindow, buildPickupDays, type DayWindow } from "./pickup-schedule";

/**
 * The fixed slot-generation parameters that reproduce the maquette's exact
 * 5 windows + 1 express tile for a 14h–19h30 opening window (verified by
 * `src/domain/checkout.test.ts`) — defined once so `PickupSlotPicker` and
 * `CheckoutView` (which needs the same slots to resolve the id the user
 * picked, and to know whether "under 2h" is promisable today) can never
 * disagree on how a slot list is built. The values are apps/api's own
 * `PICKUP_RULES` (@42markets/contracts): the API refuses any other slot.
 */
export const SLOT_PARAMS = {
  pickupDelayMinutes: PICKUP_RULES.leadMinutes,
  slotDurationMinutes: PICKUP_RULES.slotDurationMinutes,
  closingMarginMinutes: PICKUP_RULES.closingMarginMinutes,
  expressReadyMinutes: PICKUP_RULES.expressReadyMinutes,
  expressLockMinutes: PICKUP_RULES.expressLockMinutes,
} as const;

/** Express = today, while the shop is open, with time to prepare before closing — the same rule apps/api enforces at checkout. */
export function isExpressAvailable(day: ReturnType<typeof buildPickupDays>[number], window: DayWindow, now: Date): boolean {
  const minutesUntilClose = (new Date(window.closeIso).getTime() - now.getTime()) / 60_000;
  return day.isToday && now.getTime() >= new Date(window.openIso).getTime() && minutesUntilClose >= SLOT_PARAMS.expressReadyMinutes;
}

/** Every pickup slot for one day, or `[]` when that weekday has no opening hours (defensive). */
export function buildSlotsForDay(day: ReturnType<typeof buildPickupDays>[number], store: StoreDetail, now: Date): PickupSlot[] {
  const window = buildDayWindow(day, store.openingHours);
  if (!window) return [];
  return buildPickupSlots({ ...SLOT_PARAMS, ...window, now, isExpressAvailable: isExpressAvailable(day, window, now) });
}

/** Every pickup slot across the 3 visible days, keyed by `PickupDay.dateIso`. */
export function buildSlotsByDay(store: StoreDetail, now: Date): Map<string, PickupSlot[]> {
  const days = buildPickupDays(now, store.openingHours);
  const map = new Map<string, PickupSlot[]>();
  for (const day of days) {
    map.set(day.dateIso, buildSlotsForDay(day, store, now));
  }
  return map;
}

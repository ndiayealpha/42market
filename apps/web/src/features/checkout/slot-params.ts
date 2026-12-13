import { PICKUP_RULES, type PlatformRules } from "@42markets/contracts";

import type { PickupSlot } from "@/src/domain/checkout";
import { buildPickupSlots } from "@/src/domain/checkout";
import type { StoreDetail } from "@/src/domain/store-detail";

import { buildDayWindow, buildPickupDays, type DayWindow } from "./pickup-schedule";

type SlotRules = Pick<PlatformRules, "pickupLeadMinutes" | "slotDurationMinutes" | "expressReadyMinutes">;

/**
 * The slot-generation parameters — defined once so `PickupSlotPicker` and
 * `CheckoutView` (which needs the same slots to resolve the id the user
 * picked, and to know whether express is promisable today) can never
 * disagree on how a slot list is built. The values are apps/api's own:
 * the platform rules the team edits (lead time, slot length, express time)
 * plus the fixed `PICKUP_RULES` (@42markets/contracts). The API refuses any
 * other slot.
 */
export function slotParams(rules: SlotRules) {
  return {
    pickupDelayMinutes: rules.pickupLeadMinutes,
    slotDurationMinutes: rules.slotDurationMinutes,
    closingMarginMinutes: PICKUP_RULES.closingMarginMinutes,
    expressReadyMinutes: rules.expressReadyMinutes,
    expressLockMinutes: PICKUP_RULES.expressLockMinutes,
  };
}

/** Express = today, while the shop is open, with time to prepare before closing — the same rule apps/api enforces at checkout. */
export function isExpressAvailable(day: ReturnType<typeof buildPickupDays>[number], window: DayWindow, now: Date, rules: SlotRules): boolean {
  const minutesUntilClose = (new Date(window.closeIso).getTime() - now.getTime()) / 60_000;
  return day.isToday && now.getTime() >= new Date(window.openIso).getTime() && minutesUntilClose >= rules.expressReadyMinutes;
}

/** Every pickup slot for one day, or `[]` when that weekday has no opening hours (defensive). */
export function buildSlotsForDay(day: ReturnType<typeof buildPickupDays>[number], store: StoreDetail, now: Date, rules: SlotRules): PickupSlot[] {
  const window = buildDayWindow(day, store.openingHours);
  if (!window) return [];
  return buildPickupSlots({ ...slotParams(rules), ...window, now, isExpressAvailable: isExpressAvailable(day, window, now, rules) });
}

/** Every pickup slot across the 3 visible days, keyed by `PickupDay.dateIso`. */
export function buildSlotsByDay(store: StoreDetail, now: Date, rules: SlotRules): Map<string, PickupSlot[]> {
  const days = buildPickupDays(now, store.openingHours);
  const map = new Map<string, PickupSlot[]>();
  for (const day of days) {
    map.set(day.dateIso, buildSlotsForDay(day, store, now, rules));
  }
  return map;
}

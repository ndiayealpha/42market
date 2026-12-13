import { type OpeningHoursDto, PICKUP_RULES, type PickupSlotRequest, type PlatformRules } from "@42markets/contracts";

import { AppError } from "../common/app-error.js";
import { parisDate, parisInstant } from "../common/paris-time.js";

const MINUTE = 60_000;

export interface PickupWindow {
  start: Date;
  end: Date;
  isExpress: boolean;
}

function unavailable(message = "Ce créneau n'est plus disponible."): AppError {
  return AppError.badRequest("SLOT_UNAVAILABLE", message);
}

/** The shop's opening window on the Paris day of `at`, as instants — null when it's closed that day. */
function openingWindow(hours: OpeningHoursDto, at: Date): { open: Date; close: Date } | null {
  const { dateIso, weekday } = parisDate(at);
  const day = hours[weekday];
  return day ? { open: parisInstant(dateIso, day.open), close: parisInstant(dateIso, day.close) } : null;
}

/**
 * The pickup window an order is placed for — only one the web checkout could
 * have offered (see apps/web `slot-params.ts`, same `PICKUP_RULES` and the
 * platform's current `rules`): within
 * the shop's opening hours that day, with enough lead time to prepare it.
 * Anything else (a hand-made request, a stale checkout page) is refused.
 */
export function resolvePickupWindow(
  slot: PickupSlotRequest,
  hours: OpeningHoursDto,
  now: Date,
  rules: Pick<PlatformRules, "pickupLeadMinutes" | "slotDurationMinutes" | "expressReadyMinutes" | "maxDaysAhead">
): PickupWindow {
  if (slot.kind === "express") {
    const today = openingWindow(hours, now);
    if (!today || now < today.open || now.getTime() + rules.expressReadyMinutes * MINUTE > today.close.getTime()) {
      throw unavailable("Le retrait express n'est possible que pendant les heures d'ouverture de l'épicerie.");
    }
    const end = new Date(Math.min(now.getTime() + PICKUP_RULES.expressLockMinutes * MINUTE, today.close.getTime()));
    return { start: now, end, isExpress: true };
  }

  const start = new Date(slot.startIso);
  const end = new Date(slot.endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw unavailable();
  if (end.getTime() - start.getTime() > 2 * rules.slotDurationMinutes * MINUTE) throw unavailable();

  const earliestStart = now.getTime() + (rules.pickupLeadMinutes - PICKUP_RULES.leadToleranceMinutes) * MINUTE;
  if (start.getTime() < earliestStart) throw unavailable("Ce créneau est trop proche pour que l'épicerie prépare votre commande.");
  if (start.getTime() - now.getTime() > rules.maxDaysAhead * 24 * 60 * MINUTE) throw unavailable();

  const day = openingWindow(hours, start);
  if (!day || start < day.open || end > day.close) throw unavailable("Ce créneau est en dehors des horaires d'ouverture de l'épicerie.");
  return { start, end, isExpress: false };
}

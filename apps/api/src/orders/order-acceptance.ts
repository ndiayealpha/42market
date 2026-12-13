import { type OpeningHoursDto } from "@42markets/contracts";
import type { Order } from "@42markets/db";

import { parisDate, parisInstant } from "../common/paris-time.js";

const MINUTE = 60_000;
/** How far ahead to look for the shop's next opening (a full week, plus today). */
const SEARCH_DAYS = 8;

/** "2026-12-04" + 1 → "2026-12-05" (calendar arithmetic, no time zone involved). */
function shiftDate(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * The first instant, from `from` on, at which the shop is open with at least
 * `acceptanceMinutes` (the platform rule) left before closing — `from` itself when it's
 * open now. Null when the hours never open (none entered).
 */
function nextAnsweringStart(hours: OpeningHoursDto, from: Date, acceptanceMinutes: number): Date | null {
  const today = parisDate(from).dateIso;
  for (let offset = 0; offset < SEARCH_DAYS; offset += 1) {
    const dateIso = shiftDate(today, offset);
    const day = hours[parisDate(parisInstant(dateIso, "12:00")).weekday];
    if (!day) continue;
    const open = parisInstant(dateIso, day.open);
    const close = parisInstant(dateIso, day.close);
    const start = open > from ? open : from;
    if (close.getTime() - start.getTime() >= acceptanceMinutes * MINUTE) return start;
  }
  return null;
}

/**
 * When an order that just reached the shop (`from`) must have been accepted:
 * `acceptanceMinutes` (the platform rule) of opening time — an order placed at night waits
 * for the shop to open — and never after the pickup window's end (the
 * customer would come for nothing). Without usable hours, counted from `from`.
 */
export function acceptanceDeadline(from: Date, hours: OpeningHoursDto, pickupEndAt: Date, acceptanceMinutes: number): Date {
  const start = nextAnsweringStart(hours, from, acceptanceMinutes) ?? from;
  const deadline = start.getTime() + acceptanceMinutes * MINUTE;
  return new Date(Math.min(deadline, Math.max(pickupEndAt.getTime(), from.getTime() + acceptanceMinutes * MINUTE)));
}

/** Cancelled by the system before the shop ever accepted it, once its acceptance deadline had passed. */
export function isAcceptanceExpiry(order: Pick<Order, "status" | "cancelledBy" | "acceptedAt" | "acceptanceDeadlineAt" | "cancelledAt">): boolean {
  return (
    order.status === "CANCELLED" &&
    order.cancelledBy === "SYSTEM" &&
    order.acceptedAt === null &&
    order.acceptanceDeadlineAt !== null &&
    order.cancelledAt !== null &&
    order.cancelledAt >= order.acceptanceDeadlineAt
  );
}

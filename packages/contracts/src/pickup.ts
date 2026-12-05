/**
 * Pickup-slot rules shared by apps/web (which builds the slots a customer can
 * pick) and apps/api (which refuses any other slot at checkout) — one table,
 * so the two can't disagree. Times are Paris wall-clock against the shop's
 * `openingHours`.
 */
export const PICKUP_RULES = {
  /** A window must start at least this long after the order is placed. */
  leadMinutes: 20,
  slotDurationMinutes: 60,
  /** Slots stop this long before closing; the last window absorbs the remainder. */
  closingMarginMinutes: 15,
  /** Express = ready this soon, and only while the shop is open for at least this long. */
  expressReadyMinutes: 15,
  /** The express pickup window's length. */
  expressLockMinutes: 30,
  /** How far ahead a window can be booked (web offers the next 3 open days). */
  maxDaysAhead: 14,
  /** Grace the API allows on `leadMinutes` — the customer may sit on the checkout page a few minutes. */
  leadToleranceMinutes: 10,
} as const;

/** An order still open this long after its pickup window ended is cancelled and its stock released. */
export const ORDER_EXPIRY_GRACE_HOURS = 24;

/** A READY order not collected yet gets one reminder (in-app + e-mail) this long before its window closes. */
export const PICKUP_REMINDER_LEAD_MINUTES = 30;

/**
 * The fixed part of the pickup-slot rules, shared by apps/web (which builds
 * the slots a customer can pick) and apps/api (which refuses any other slot
 * at checkout). The editable part (lead time, slot length, express time,
 * days ahead) is `PlatformRules` (platform-rules.ts). Times are Paris
 * wall-clock against the shop's `openingHours`.
 */
export const PICKUP_RULES = {
  /** Slots stop this long before closing; the last window absorbs the remainder. */
  closingMarginMinutes: 15,
  /** The express pickup window's length. */
  expressLockMinutes: 30,
  /** Grace the API allows on the lead time — the customer may sit on the checkout page a few minutes. */
  leadToleranceMinutes: 10,
} as const;

/** An order still open this long after its pickup window ended is cancelled and its stock released. */
export const ORDER_EXPIRY_GRACE_HOURS = 24;

/** A READY order not collected yet gets one reminder (in-app + e-mail) this long before its window closes. */
export const PICKUP_REMINDER_LEAD_MINUTES = 30;

import { z } from "zod";

/**
 * The order rules the platform team edits from the admin space
 * (`platform_settings`). apps/api enforces them (checkout, acceptance
 * deadline, reminders, commission) and serves them publicly
 * (`GET /api/v1/platform/rules`) so apps/web builds the same pickup slots
 * and shows the same promises. Changes apply to new orders only: an
 * order keeps the acceptance deadline and commission rate it was placed with.
 */

/** Bounds of each rule — what the admin form allows and the API accepts. */
export const PLATFORM_RULE_BOUNDS = {
  commissionPercent: { min: 0, max: 20 },
  acceptanceMinutes: { min: 5, max: 120 },
  acceptanceReminderMinutes: { min: 1, max: 60 },
  pickupLeadMinutes: { min: 5, max: 240 },
  slotDurationMinutes: { min: 15, max: 240 },
  expressReadyMinutes: { min: 5, max: 120 },
  /** At least 3: apps/web offers the next 3 open days. */
  maxDaysAhead: { min: 3, max: 60 },
} as const;

const B = PLATFORM_RULE_BOUNDS;
const minutes = (bounds: { min: number; max: number }, label: string) =>
  z
    .number({ error: `${label} : indiquez un nombre.` })
    .int(`${label} : un nombre entier de minutes.`)
    .min(bounds.min, `${label} : au moins ${bounds.min} min.`)
    .max(bounds.max, `${label} : au plus ${bounds.max} min.`);

const rulesShape = z.object({
  /** Percent of each captured card payment kept by the platform (application fee). Two decimals at most. */
  commissionPercent: z
    .number({ error: "Commission : indiquez un nombre." })
    .min(B.commissionPercent.min, `Commission : au moins ${B.commissionPercent.min} %.`)
    .max(B.commissionPercent.max, `Commission : au plus ${B.commissionPercent.max} %.`)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Commission : deux décimales au plus."),
  /** Opening time the shop has to accept a new order before it is cancelled. */
  acceptanceMinutes: minutes(B.acceptanceMinutes, "Délai d'acceptation"),
  /** Second alert to the shop this long before the acceptance deadline. */
  acceptanceReminderMinutes: minutes(B.acceptanceReminderMinutes, "Rappel"),
  /** A pickup window must start at least this long after ordering. */
  pickupLeadMinutes: minutes(B.pickupLeadMinutes, "Délai avant retrait"),
  slotDurationMinutes: minutes(B.slotDurationMinutes, "Durée d'un créneau").refine((value) => value % 5 === 0, "Durée d'un créneau : un multiple de 5 min."),
  /** Express = ready this soon, while the shop is open for at least this long. */
  expressReadyMinutes: minutes(B.expressReadyMinutes, "Préparation express"),
  /** How far ahead a window can be booked. */
  maxDaysAhead: z
    .number({ error: "Réservation à l'avance : indiquez un nombre." })
    .int("Réservation à l'avance : un nombre entier de jours.")
    .min(B.maxDaysAhead.min, `Réservation à l'avance : au moins ${B.maxDaysAhead.min} jours.`)
    .max(B.maxDaysAhead.max, `Réservation à l'avance : au plus ${B.maxDaysAhead.max} jours.`),
});

export const platformRulesSchema = rulesShape.superRefine((rules, context) => {
  if (rules.acceptanceReminderMinutes >= rules.acceptanceMinutes) {
    context.addIssue({ code: "custom", path: ["acceptanceReminderMinutes"], message: "Le rappel doit partir avant la fin du délai d'acceptation." });
  }
});
export type PlatformRules = z.infer<typeof rulesShape>;
/** The rules without the cross-field check (response schemas). */
export const platformRulesShapeSchema = rulesShape;

/** The values hard-coded before the rules became editable (also the table's defaults). */
export const DEFAULT_PLATFORM_RULES: PlatformRules = {
  commissionPercent: 1,
  acceptanceMinutes: 15,
  acceptanceReminderMinutes: 5,
  pickupLeadMinutes: 20,
  slotDurationMinutes: 60,
  expressReadyMinutes: 15,
  maxDaysAhead: 14,
};

/** Admin edit: the full set of rules (the form always sends every field). */
export const updatePlatformRulesSchema = platformRulesSchema;
export type UpdatePlatformRulesRequest = PlatformRules;

/**
 * "Accès restreint" (admin settings): while on, only signed-in platform
 * admins reach the site — apps/web sends everyone else to the sign-in gate.
 * Public read so the web proxy can check it on each request.
 */
export const siteAccessSchema = z.object({ restricted: z.boolean() });
export type SiteAccess = z.infer<typeof siteAccessSchema>;
export const updateSiteAccessSchema = siteAccessSchema;
export type UpdateSiteAccessRequest = SiteAccess;

/** The commission on a captured amount, in cents (rounded to the nearest cent). */
export function platformFeeCents(capturedCents: number, commissionPercent: number): number {
  return Math.round((capturedCents * commissionPercent) / 100);
}

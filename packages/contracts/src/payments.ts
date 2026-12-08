import { z } from "zod";

/**
 * Card payments (Stripe Checkout): the card is AUTHORIZED when the customer
 * orders and only CAPTURED at pickup, for what was actually handed over
 * (articles the shop marked missing are never charged). Off — every client
 * shows the card option greyed out — until the API has Stripe keys.
 */
export const paymentStatusSchema = z.enum(["NONE", "PENDING", "AUTHORIZED", "CAPTURED", "CANCELLED", "FAILED"]);
export type PaymentStatusDto = z.infer<typeof paymentStatusSchema>;

/** A card hold lasts about 7 days: a card-paid pickup must start within this many days. */
export const ONLINE_PAYMENT_MAX_DAYS_AHEAD = 6;

/** How long the customer has to complete the Stripe page (Stripe's minimum is 30 min). */
export const CHECKOUT_SESSION_TTL_MINUTES = 30;

/** `GET /payments/config` (public). */
export const paymentConfigResponseSchema = z.object({ cardPaymentEnabled: z.boolean() });
export type PaymentConfigResponse = z.infer<typeof paymentConfigResponseSchema>;

/** `POST /orders/:id/payment/resume` — the still-open Stripe page of an order awaiting payment. */
export const resumePaymentResponseSchema = z.object({ checkoutUrl: z.string() });
export type ResumePaymentResponse = z.infer<typeof resumePaymentResponseSchema>;

/**
 * Stripe Connect: the platform's commission on each card order, kept at
 * capture (application fee); the rest goes to the shop's connected account.
 */
export const PLATFORM_COMMISSION_PERCENT = 1;

/** The commission on a captured amount, in cents (rounded to the nearest cent). */
export function platformFeeCents(capturedCents: number): number {
  return Math.round((capturedCents * PLATFORM_COMMISSION_PERCENT) / 100);
}

/**
 * A shop's Stripe Connect account, as the back-office presents it — derived
 * by apps/api from Stripe's own data (capabilities + requirements), never
 * from the client or from "the merchant came back from Stripe".
 */
export const stripeAccountStatusSchema = z.enum(["NOT_CONNECTED", "ONBOARDING_REQUIRED", "PENDING", "RESTRICTED", "ENABLED", "DISABLED"]);
export type StripeAccountStatusDto = z.infer<typeof stripeAccountStatusSchema>;

/** A Stripe capability as reported by Stripe (v1 view: active / inactive / pending), or not requested. */
export const stripeCapabilityStatusSchema = z.enum(["active", "inactive", "pending", "unrequested"]);
export type StripeCapabilityStatus = z.infer<typeof stripeCapabilityStatusSchema>;

/** Something Stripe still needs: its key (e.g. "representative.dob.day") and a French label. Never the value. */
export const stripeRequirementSchema = z.object({ key: z.string(), label: z.string() });
export type StripeRequirementDto = z.infer<typeof stripeRequirementSchema>;

/** `GET /merchant/shops/:shopId/payouts` and `POST …/payouts/sync`. */
export const merchantPayoutsResponseSchema = z.object({
  /** False while the platform itself has no Stripe keys: nothing to set up yet. */
  cardPaymentEnabled: z.boolean(),
  status: stripeAccountStatusSchema,
  commissionPercent: z.number(),
  /** Whether the signed-in member may open the Stripe onboarding (owner only). */
  canManage: z.boolean(),
  /** Null until a Stripe account exists. */
  capabilities: z.object({ cardPayments: stripeCapabilityStatusSchema, transfers: stripeCapabilityStatusSchema, payouts: z.boolean() }).nullable(),
  requirements: z.object({
    /** To provide now (card payments / payouts are or will be paused without it). */
    currentlyDue: z.array(stripeRequirementSchema),
    /** Overdue: capabilities are paused until provided. */
    pastDue: z.array(stripeRequirementSchema),
    /** Submitted, Stripe is checking it. */
    pendingVerification: z.array(stripeRequirementSchema),
    /** Will be needed later (e.g. past a sales threshold). */
    eventuallyDue: z.array(stripeRequirementSchema),
  }),
  /** Why Stripe disabled payments on the account, in French; null when it didn't. */
  disabledReason: z.string().nullable(),
  /** When apps/api last read the account from Stripe. */
  syncedAt: z.string().nullable(),
});
export type MerchantPayoutsResponse = z.infer<typeof merchantPayoutsResponseSchema>;

/** `POST /merchant/shops/:shopId/payouts/onboarding-link` — a single-use Stripe URL. */
export const merchantPayoutsLinkResponseSchema = z.object({ url: z.string() });
export type MerchantPayoutsLinkResponse = z.infer<typeof merchantPayoutsLinkResponseSchema>;

/** The connected account's own Stripe Dashboard (full dashboard: the merchant signs in there). */
export const STRIPE_DASHBOARD_URL = "https://dashboard.stripe.com";

const REQUIREMENT_LABELS: Array<[prefix: string, label: string]> = [
  ["business_type", "Type d'entreprise"],
  ["business_profile.mcc", "Secteur d'activité"],
  ["business_profile.product_description", "Description de l'activité"],
  ["business_profile.support_phone", "Téléphone du service client"],
  ["business_profile.url", "Site web de l'entreprise"],
  ["business_profile.name", "Nom commercial"],
  ["external_account", "Compte bancaire (IBAN) pour les virements"],
  ["tos_acceptance", "Acceptation des conditions Stripe"],
  ["representative.address", "Adresse du représentant légal"],
  ["representative.dob", "Date de naissance du représentant légal"],
  ["representative.email", "E-mail du représentant légal"],
  ["representative.first_name", "Nom du représentant légal"],
  ["representative.last_name", "Nom du représentant légal"],
  ["representative.phone", "Téléphone du représentant légal"],
  ["representative.verification", "Pièce d'identité du représentant légal"],
  ["representative.relationship", "Fonction du représentant légal"],
  ["representative", "Informations du représentant légal"],
  ["individual.address", "Votre adresse"],
  ["individual.dob", "Votre date de naissance"],
  ["individual.email", "Votre e-mail"],
  ["individual.first_name", "Votre nom"],
  ["individual.last_name", "Votre nom"],
  ["individual.phone", "Votre téléphone"],
  ["individual.verification", "Votre pièce d'identité"],
  ["individual", "Vos informations personnelles"],
  ["company.address", "Adresse de l'entreprise"],
  ["company.name", "Raison sociale"],
  ["company.tax_id", "Numéro SIREN / SIRET"],
  ["company.registration_number", "Numéro d'immatriculation"],
  ["company.phone", "Téléphone de l'entreprise"],
  ["company.verification", "Justificatif d'entreprise"],
  ["company", "Informations sur l'entreprise"],
  ["owners", "Bénéficiaires effectifs"],
  ["directors", "Dirigeants"],
  ["executives", "Dirigeants"],
  ["person_", "Informations d'une personne liée à l'entreprise"],
];

/** French label of a Stripe requirement key; unknown keys get a generic label (the key stays available). */
export function stripeRequirementLabel(key: string): string {
  return REQUIREMENT_LABELS.find(([prefix]) => key === prefix || key.startsWith(`${prefix}.`) || (prefix.endsWith("_") && key.startsWith(prefix)))?.[1] ?? "Autre information demandée par Stripe";
}

/** Requirement keys → one entry per distinct label (dob.day/month/year are one thing to the merchant). */
export function toStripeRequirements(keys: readonly string[]): StripeRequirementDto[] {
  const seen = new Set<string>();
  const result: StripeRequirementDto[] = [];
  for (const key of keys) {
    const label = stripeRequirementLabel(key);
    if (seen.has(label)) continue;
    seen.add(label);
    result.push({ key, label });
  }
  return result;
}

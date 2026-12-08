import type { StripeAccountStatusDto } from "@42markets/contracts";

import type { ConnectedAccountSnapshot } from "./payment-gateway.js";

/** Stripe's `disabled_reason` values that end the account for good (vs. information to provide). */
function isPermanentlyDisabled(reason: string | null): boolean {
  return reason !== null && (reason.startsWith("rejected.") || reason === "listed");
}

/**
 * The business status of a shop's Stripe account, computed only from what
 * Stripe reports (never from the client, nor from "the merchant came back
 * from the onboarding page"):
 *
 * - DISABLED: Stripe rejected the account.
 * - ENABLED: card payments AND payouts are active — the only state in which
 *   the shop is offered card payment.
 * - ONBOARDING_REQUIRED: the onboarding form was never submitted.
 * - RESTRICTED: Stripe needs something from the merchant (currently/past due).
 * - PENDING: everything submitted, Stripe is verifying.
 */
export function deriveStripeAccountStatus(account: ConnectedAccountSnapshot): Exclude<StripeAccountStatusDto, "NOT_CONNECTED"> {
  if (isPermanentlyDisabled(account.disabledReason)) return "DISABLED";
  if (account.capabilities.cardPayments === "active" && account.chargesEnabled && account.payoutsEnabled) return "ENABLED";
  if (!account.detailsSubmitted) return "ONBOARDING_REQUIRED";
  if (account.requirements.pastDue.length > 0 || account.requirements.currentlyDue.length > 0) return "RESTRICTED";
  return "PENDING";
}

const DISABLED_REASON_LABELS: Record<string, string> = {
  "requirements.past_due": "Des informations demandées par Stripe n'ont pas été fournies à temps.",
  "requirements.pending_verification": "Stripe vérifie les informations transmises.",
  under_review: "Stripe examine le compte.",
  listed: "Le compte a été refusé par Stripe.",
  platform_paused: "Le compte est mis en pause par 42 Markets.",
  "rejected.fraud": "Le compte a été refusé par Stripe.",
  "rejected.incomplete_verification": "Le compte a été refusé : vérification incomplète.",
  "rejected.listed": "Le compte a été refusé par Stripe.",
  "rejected.other": "Le compte a été refusé par Stripe.",
  "rejected.terms_of_service": "Le compte a été refusé : conditions d'utilisation non respectées.",
};

/** Stripe's `disabled_reason` in French (unknown reasons keep a generic sentence). */
export function disabledReasonLabel(reason: string | null): string | null {
  if (!reason) return null;
  return DISABLED_REASON_LABELS[reason] ?? "Stripe a suspendu les paiements sur ce compte.";
}

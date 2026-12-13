import type { PlatformRules } from "@42markets/contracts";

/**
 * Every pickup promise the UI makes, written from the rules the checkout and
 * apps/api actually enforce (the platform rules the team edits in the admin
 * space) — never a hand-typed "sous 2h" or "15 à 30 min". Pickup is free.
 */
type PickupRules = Pick<PlatformRules, "pickupLeadMinutes" | "expressReadyMinutes">;

/** "Express en 15 min" — only while the shop is open. */
export function expressLabel(rules: PickupRules): string {
  return `Express en ${rules.expressReadyMinutes} min`;
}

/** "Créneaux dès 20 min · express en 15 min" */
export function pickupSlotsLabel(rules: PickupRules): string {
  return `Créneaux dès ${rules.pickupLeadMinutes} min · express en ${rules.expressReadyMinutes} min`;
}

/** "Retrait gratuit · express en 15 min aux heures d'ouverture" */
export function freePickupLabel(rules: PickupRules): string {
  return `Retrait gratuit · express en ${rules.expressReadyMinutes} min aux heures d'ouverture`;
}

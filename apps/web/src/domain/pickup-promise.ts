import { PICKUP_RULES } from "@42markets/contracts";

/**
 * Every pickup promise the UI makes, written from the rules the checkout and
 * apps/api actually enforce (PICKUP_RULES) — never a hand-typed "sous 2h" or
 * "15 à 30 min". Pickup is free and paid at the counter (no online payment).
 */
export const EXPRESS_READY_MINUTES = PICKUP_RULES.expressReadyMinutes;

/** "Express en 15 min" — only while the shop is open. */
export const EXPRESS_LABEL = `Express en ${PICKUP_RULES.expressReadyMinutes} min`;

/** "Créneaux dès 20 min · express en 15 min" */
export const PICKUP_SLOTS_LABEL = `Créneaux dès ${PICKUP_RULES.leadMinutes} min · express en ${PICKUP_RULES.expressReadyMinutes} min`;

/** "Retrait gratuit · express en 15 min aux heures d'ouverture" */
export const FREE_PICKUP_LABEL = `Retrait gratuit · express en ${PICKUP_RULES.expressReadyMinutes} min aux heures d'ouverture`;

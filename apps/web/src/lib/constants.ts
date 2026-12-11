/**
 * Small app-wide constants that don't belong to any one domain module —
 * kept here instead of duplicated at each call site.
 */

/** The app's one VAT rate, applied to every Click & Collect total (the minimal Panier page and Page K share it — rule: pas de calcul dupliqué). Also duplicated server-side in apps/api's OrdersService — keep both in sync by hand. */
export const VAT_RATE_PERCENT = 5.5;

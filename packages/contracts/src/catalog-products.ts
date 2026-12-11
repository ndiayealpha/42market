/**
 * Global product catalog — the rules every side shares (apps/api, the seed,
 * apps/web): how the search text is normalized and what a valid barcode is.
 */

/**
 * Lower-case, accents removed, whitespace collapsed: "Riz Parfumé  Brisé" →
 * "riz parfume brise". `catalog_products.search_text` is stored this way and
 * every query is normalized the same, so "epices" finds "Épices".
 * (The global_catalog migration's backfill spells out the same mapping in SQL.)
 */
export function normalizeCatalogSearchText(value: string): string {
  return value.replace(/[œŒ]/g, "oe").replace(/[æÆ]/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The `search_text` of a reference sheet: what a grocer may type to find it. */
export function catalogSearchTextOf(sheet: { name: string; brand?: string | null; gtin?: string | null; reference: string }): string {
  return normalizeCatalogSearchText([sheet.name, sheet.brand, sheet.gtin, sheet.reference].filter(Boolean).join(" "));
}

/** Spaces and dashes a scanner or a label may add ("3 017620 422003") are dropped. */
export function normalizeGtin(value: string): string {
  return value.replace(/[\s-]/g, "");
}

/**
 * EAN-8, UPC-A (12), EAN-13 or GTIN-14, with its GS1 check digit verified —
 * a mistyped barcode is refused instead of creating a sheet nobody can scan.
 */
export function isValidGtin(value: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop() as number;
  // From the right (check digit excluded), weights alternate 3, 1, 3…
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** What looks like a barcode in the search box (8–14 digits, spaces allowed). */
export function looksLikeGtin(query: string): boolean {
  return /^\d{8,14}$/.test(normalizeGtin(query));
}

/** Euros as the app stores them (float, 2 decimals) ↔ integer cents. */
export function eurosToCents(euros: number): number {
  return Math.round(euros * 100);
}

export function centsToEuros(cents: number): number {
  return Math.round(cents) / 100;
}

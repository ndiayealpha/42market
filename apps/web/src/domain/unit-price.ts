import { formatPrice } from "@/src/lib/format";

/**
 * "1,80 €/kg", "3,20 €/L", "2,25 €/pce" read from the free-text packaging
 * label a grocer typed ("sachet 500g", "bouteille 1L", "le lot de 2 pièces").
 * Null whenever the label gives no exact quantity ("le filet", "approx.
 * 1,2kg") — no per-unit price is better than a wrong one.
 */
export function formatPackagingUnitPrice(price: number, packagingLabel: string): string | null {
  const label = packagingLabel.toLowerCase();
  if (label.includes("approx") || label.includes("environ") || label.includes("~")) return null;

  const measure = /(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml)\b/.exec(label);
  if (measure) {
    const amount = Number(measure[1].replace(",", "."));
    if (!(amount > 0)) return null;
    const unit = measure[2];
    if (unit === "kg") return `${formatPrice(price / amount)}/kg`;
    if (unit === "g") return `${formatPrice((price / amount) * 1000)}/kg`;
    if (unit === "l") return `${formatPrice(price / amount)}/L`;
    if (unit === "cl") return `${formatPrice((price / amount) * 100)}/L`;
    return `${formatPrice((price / amount) * 1000)}/L`;
  }

  const pieces = /(\d+)\s*pi[eè]ces?\b/.exec(label);
  if (pieces) {
    const count = Number(pieces[1]);
    return count > 0 ? `${formatPrice(price / count)}/pce` : null;
  }
  if (/^(la |une )?pi[eè]ce\b/.test(label)) return `${formatPrice(price)}/pce`;
  if (/^(le )?kilo\b/.test(label)) return `${formatPrice(price)}/kg`;
  return null;
}

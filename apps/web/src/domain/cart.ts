import type { Media } from "@/src/domain/store-merchandising";
import { formatPrice } from "@/src/lib/format";

export interface CartLine {
  id: string;
  productId: string;
  name: string;
  packagingLabel: string;
  quantity: number;
  unitPrice: number;
  image: Media;
  /** Small green accroche, e.g. "Récolté sous 48h" — omitted when the line has none. */
  accrocheLabel?: string;
  /** Units the shop still has, as of the last catalog check (see `repriceLines`) — the line can't go above it. */
  stockQuantity?: number;
}

/** No line goes above this, whatever the stock (same cap as the product page's own stepper ceiling). */
export const MAX_QUANTITY_PER_LINE = 20;

/** The most of this line a customer can order: the shop's last known stock, within the per-line cap. */
export function maxLineQuantity(line: Pick<CartLine, "stockQuantity">): number {
  return line.stockQuantity === undefined ? MAX_QUANTITY_PER_LINE : Math.max(0, Math.min(MAX_QUANTITY_PER_LINE, line.stockQuantity));
}

/** "Plus que 3" under a line when the shop is nearly out — only when the stock is known and low. */
export const LOW_STOCK_HINT_THRESHOLD = 5;

export interface Cart {
  storeSlug: string;
  storeName: string;
  lines: CartLine[];
}

/** Rounded to the cent — the one place a line's price × quantity is computed (rule: pas de calcul dupliqué). */
export function computeLineTotal(line: Pick<CartLine, "unitPrice" | "quantity">): number {
  return Math.round(line.unitPrice * line.quantity * 100) / 100;
}

/** Prices in this repo are VAT-included (see `store-merchandising.ts`) — this extracts the VAT portion already inside `amount`, not an amount to add. */
export function computeVatAmount(amount: number, vatRatePercent: number): number {
  const vat = amount - amount / (1 + vatRatePercent / 100);
  return Math.round(vat * 100) / 100;
}

/**
 * The typed line list behind `OrderTotals` — the SAME shape and the SAME
 * builder for Page K (not yet paid) and Page S (paid or not), so the two
 * screens can never drift apart on what a total is made of (incohérence #5:
 * K showed 1,03 € of VAT, S showed 0,98 € for the identical 19,80 €).
 */
export type OrderTotalLine =
  | { kind: "subtotal"; amount: number }
  | { kind: "discount"; amount: number; label: string }
  | { kind: "service"; label: string; infoText: string }
  | { kind: "included"; label: string }
  | { kind: "total"; amount: number; vatAmount: number; vatRatePercent: number; isPaid: boolean };

export interface BuildOrderTotalsOptions {
  discountAmount?: number;
  vatRatePercent: number;
  isPaid: boolean;
}

export function buildOrderTotals(lines: Pick<CartLine, "unitPrice" | "quantity">[], options: BuildOrderTotalsOptions): OrderTotalLine[] {
  const subtotal = Math.round(lines.reduce((sum, line) => sum + computeLineTotal(line), 0) * 100) / 100;
  const discount = options.discountAmount ?? 0;
  const total = Math.round((subtotal - discount) * 100) / 100;
  const vatAmount = computeVatAmount(total, options.vatRatePercent);

  const result: OrderTotalLine[] = [{ kind: "subtotal", amount: subtotal }];
  if (discount > 0) result.push({ kind: "discount", amount: discount, label: "Remise" });
  result.push({
    kind: "service",
    label: "Préparation Click & Collect",
    infoText: "La préparation de votre panier en boutique est gratuite, sans minimum d'achat.",
  });
  result.push({ kind: "total", amount: total, vatAmount, vatRatePercent: options.vatRatePercent, isPaid: options.isPaid });
  return result;
}

export function formatOrderTotalAmount(amount: number): string {
  return formatPrice(amount);
}

/** The catalog's current state of a product, as far as a cart line cares. */
export interface CurrentProduct {
  id: string;
  name: string;
  packagingLabel: string;
  price: number;
  imageUrl: string | null;
  /** Units left at the shop (apps/api's `stockQuantity`). */
  stockQuantity: number;
}

export interface RepriceResult {
  lines: CartLine[];
  /** Lines whose unit price moved since they were added. */
  repricedNames: string[];
  /** Lines dropped because the product is no longer sold (deactivated, deleted, shop offline). */
  removedNames: string[];
  /** Lines dropped because the shop has none left. */
  soldOutNames: string[];
  /** Lines lowered to what the shop still has, e.g. "Igname (il en reste 15)". */
  cappedLabels: string[];
}

/**
 * A cart can sit in a session for hours: its prices are a snapshot. The
 * order is always charged at the catalog's current price (apps/api re-reads
 * it), so the cart is brought up to date first — the customer never sees one
 * total and pays another. `current` is what `GET /products?ids=` returned.
 */
export function repriceLines(lines: CartLine[], current: CurrentProduct[]): RepriceResult {
  const byId = new Map(current.map((product) => [product.id, product]));
  const repricedNames: string[] = [];
  const removedNames: string[] = [];
  const soldOutNames: string[] = [];
  const cappedLabels: string[] = [];
  const next: CartLine[] = [];
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product) {
      removedNames.push(line.name);
      continue;
    }
    const stockQuantity = Math.max(0, product.stockQuantity);
    if (stockQuantity === 0) {
      soldOutNames.push(product.name);
      continue;
    }
    if (product.price !== line.unitPrice) repricedNames.push(product.name);
    const quantity = Math.min(line.quantity, maxLineQuantity({ stockQuantity }));
    if (quantity < line.quantity) cappedLabels.push(`${product.name} (il en reste ${stockQuantity})`);
    next.push({
      ...line,
      name: product.name,
      packagingLabel: product.packagingLabel,
      unitPrice: product.price,
      quantity,
      stockQuantity,
      image: { src: product.imageUrl ?? line.image.src, alt: product.name },
    });
  }
  return { lines: next, repricedNames, removedNames, soldOutNames, cappedLabels };
}

export interface CartSnapshot {
  storeSlug: string | null;
  storeName: string | null;
  lines: CartLine[];
}

/**
 * What `CartSync` does when it meets the account's saved cart (every page
 * load while signed in, not only right after signing in). `ownerId` is the
 * account the tab's cart was last synced for (null = filled while signed
 * out, or a fresh tab):
 * - same account → the tab's cart is this account's own copy (synced, or
 *   newer by at most one debounce): keep it, or take the saved one when the
 *   tab's is empty — never add them up, or every reload doubled the cart;
 * - another account → the tab's cart isn't this customer's: the saved one;
 * - signed out → combine them once (`mergeCarts`).
 */
export function planCartHydration(
  local: CartSnapshot,
  server: CartSnapshot,
  owner: { ownerId: string | null; userId: string }
): ReturnType<typeof mergeCarts> {
  if (owner.ownerId === owner.userId) return local.lines.length === 0 ? { kind: "use-server" } : { kind: "keep-local" };
  if (owner.ownerId !== null) return { kind: "use-server" };
  return mergeCarts(local, server);
}

/**
 * Signing in with a cart already in this tab (filled while signed out) and
 * another one saved on the account:
 * - one of them empty → the other one;
 * - same shop → both merged, a product in both keeping the sum (capped like
 *   any line; the stock check at the cart/checkout lowers it if needed);
 * - two shops → `conflict`: a cart holds one shop only, the customer chooses.
 */
export function mergeCarts(
  local: CartSnapshot,
  server: CartSnapshot
): { kind: "keep-local" } | { kind: "use-server" } | { kind: "merged"; cart: CartSnapshot } | { kind: "conflict" } {
  if (server.lines.length === 0) return { kind: "keep-local" };
  if (local.lines.length === 0) return { kind: "use-server" };
  if (local.storeSlug !== server.storeSlug) return { kind: "conflict" };
  const lines = server.lines.map((line) => ({ ...line }));
  for (const line of local.lines) {
    const same = lines.find((candidate) => candidate.productId === line.productId);
    if (same) same.quantity = Math.min(same.quantity + line.quantity, maxLineQuantity({ stockQuantity: line.stockQuantity ?? same.stockQuantity }));
    else lines.push({ ...line });
  }
  return { kind: "merged", cart: { storeSlug: server.storeSlug, storeName: server.storeName ?? local.storeName, lines } };
}

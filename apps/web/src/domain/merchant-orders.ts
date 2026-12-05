import type { MerchantOrderDto, MerchantOrderStatusDto } from "@42markets/contracts";

import type { Media } from "@/src/domain/store-merchandising";

/**
 * The "Commandes" screen is one page with 4 filter chips (toutes/à
 * préparer/prêt/terminé), same URL-driven-filter pattern as the Stocks
 * screen (see `merchant-stock.ts`) and Notifications/Favoris before it.
 */
export type OrderFilter = "toutes" | "a-preparer" | "pret" | "termine";

export const ORDER_FILTER_CONFIG: Record<OrderFilter, { label: string; pageTitle: string }> = {
  toutes: { label: "Toutes", pageTitle: "Nos commandes" },
  "a-preparer": { label: "À préparer", pageTitle: "Commandes à préparer" },
  pret: { label: "Prêt", pageTitle: "Commandes prêtes" },
  termine: { label: "Terminé", pageTitle: "Commandes terminées" },
};

export function parseOrderFilter(value: string | undefined): OrderFilter {
  if (value && value in ORDER_FILTER_CONFIG) return value as OrderFilter;
  return "toutes";
}

/**
 * `a-preparer`/`en-preparation` are both surfaced under the "À préparer"
 * filter chip (the merchant has started packing but isn't done) — same
 * "lens over one list" idea as `StockFilter`, not a filter per status.
 * `refuse` joins "Terminé": a refused order is closed, same as a
 * delivered one.
 */
/** apps/api's merchant vocabulary — `merchantOrderStatusSchema` in @42markets/contracts. */
export type OrderStatus = MerchantOrderStatusDto;

export interface MerchantOrderItem {
  id: string;
  name: string;
  image: Media;
  quantity: number;
  /** "pièces" / "lot 1kg" / "500g" — free-form, matches how each product is actually sold. */
  unitLabel: string;
  unitPrice: number;
  /** "Cat. 1 • Calibre A" / "Tranché : Non" / "Vertes" — never fabricated when the mock product has nothing to say. */
  detail?: string;
  isAvailable: boolean;
  isPacked: boolean;
}

export type RefusalReasonId = NonNullable<MerchantOrderDto["refusalReasonId"]>;

export interface RefusalReason {
  id: RefusalReasonId;
  label: string;
  description: string;
  recommended?: boolean;
  /** Only "produits-manquants" links back to the item-selection step. */
  requiresItemSelection?: boolean;
}

export const REFUSAL_REASONS: RefusalReason[] = [
  {
    id: "produits-manquants",
    label: "Produits manquants ou incomplets",
    description: "Un ou plusieurs articles sont indisponibles. Taguer les produits concernés pour proposer une alternative.",
    recommended: true,
    requiresItemSelection: true,
  },
  {
    id: "rupture-stock",
    label: "Rupture de stock temporaire",
    description: "L'ensemble des stocks clés n'est plus disponible pour assurer cette commande.",
  },
  {
    id: "boutique-fermee",
    label: "Boutique momentanément fermée",
    description: "Fermeture exceptionnelle, inventaire imprévu ou fin de service dépassée.",
  },
];

export interface MerchantOrder {
  id: string;
  number: string;
  customerName: string;
  status: OrderStatus;
  isUrgent: boolean;
  pickupAtIso: string;
  receivedAtIso: string;
  note?: string;
  estimatedWeightKg?: number;
  items: MerchantOrderItem[];
  refusalReasonId?: RefusalReasonId;
  /** For a closed ("refuse") order: the shop refused it, the customer cancelled it, or it expired uncollected. */
  cancelledBy?: MerchantOrderDto["cancelledBy"];
  /** Absent = on-site payment (older fixtures). */
  paymentMethod?: MerchantOrderDto["paymentMethod"];
  paymentStatus?: MerchantOrderDto["paymentStatus"];
}

/** What the counter must know about payment: card orders are charged automatically at handover (available items only). */
export function merchantPaymentLabel(order: Pick<MerchantOrder, "paymentMethod" | "paymentStatus">): string {
  if (order.paymentMethod !== "ONLINE") return "À régler sur place";
  switch (order.paymentStatus) {
    case "CAPTURED":
      return "Payé par carte";
    case "AUTHORIZED":
      return "Payé par carte (débité au retrait)";
    default:
      // Hold lost or released (e.g. pickup long after the order): the customer pays at the counter.
      return "Carte non débitée — à régler sur place";
  }
}

/** "Refusée" is only true when the shop refused: a customer cancellation or an expiry says so. */
export function closedOrderLabel(order: Pick<MerchantOrder, "cancelledBy">): string {
  if (order.cancelledBy === "CUSTOMER") return "Annulée par le client";
  if (order.cancelledBy === "SYSTEM") return "Expirée (non retirée)";
  return "Refusée";
}

/** Pure, testable — the one place that turns a filter chip into a predicate (rule O: no per-screen `if` scattered across views). */
export function matchesOrderFilter(order: MerchantOrder, filter: OrderFilter): boolean {
  switch (filter) {
    case "toutes":
      return true;
    case "a-preparer":
      return order.status === "a-preparer" || order.status === "en-preparation";
    case "pret":
      return order.status === "pret";
    case "termine":
      return order.status === "termine" || order.status === "refuse";
    default: {
      const exhaustive: never = filter;
      throw new Error(`Unhandled order filter: ${JSON.stringify(exhaustive)}`);
    }
  }
}

export function filterOrders(orders: MerchantOrder[], filter: OrderFilter): MerchantOrder[] {
  return orders.filter((order) => matchesOrderFilter(order, filter));
}

export interface OrderFilterCounts {
  toutes: number;
  "a-preparer": number;
  pret: number;
  termine: number;
}

export function countOrdersByFilter(orders: MerchantOrder[]): OrderFilterCounts {
  const filters = Object.keys(ORDER_FILTER_CONFIG) as OrderFilter[];
  return filters.reduce((counts, filter) => {
    counts[filter] = filterOrders(orders, filter).length;
    return counts;
  }, {} as OrderFilterCounts);
}

/** Real arithmetic from the order's own items — never a hardcoded total (same rule as `computePotentialRevenueSaved` on the Stocks screen). */
/** What the customer pays — items marked unavailable are not handed over, so not charged (same rule as apps/api's order history). */
export function computeOrderTotal(order: Pick<MerchantOrder, "items">): number {
  return order.items.reduce((total, item) => (item.isAvailable ? total + item.quantity * item.unitPrice : total), 0);
}

export interface PackingProgress {
  packed: number;
  total: number;
  percent: number;
}

export function computePackingProgress(order: Pick<MerchantOrder, "items">): PackingProgress {
  const total = order.items.length;
  const packed = order.items.filter((item) => item.isPacked).length;
  return { packed, total, percent: total === 0 ? 0 : Math.round((packed / total) * 100) };
}

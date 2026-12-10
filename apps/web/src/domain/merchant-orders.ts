import type { MerchantOrderDto, MerchantOrderSlotDto, MerchantOrderStateDto, MerchantOrderStatusDto } from "@42markets/contracts";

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
  termine: { label: "Terminé", pageTitle: "Commandes passées" },
};

/** "Créneau de retrait" of the filters panel — apps/api's `merchantOrderSlotSchema`. */
export type OrderSlot = MerchantOrderSlotDto;
/** "Statut de préparation" of the filters panel — apps/api's `merchantOrderStateSchema`. */
export type OrderState = MerchantOrderStateDto;
export type OrderSlotCounts = Record<OrderSlot, number>;

export const ORDER_SLOT_LABELS: Record<OrderSlot, string> = {
  aujourdhui: "Aujourd'hui",
  demain: "Demain",
  urgent: "Retraits urgents (< 1h)",
  tous: "Toutes les dates",
};

export const ORDER_STATE_LABELS: Record<OrderState, string> = {
  "a-accepter": "Nouvelles commandes à accepter",
  "a-preparer": "À préparer en priorité",
  "pret-photo": "Prêt avec preuve photo validée",
  incident: "Commandes avec incident / manquant",
};

const SLOTS = Object.keys(ORDER_SLOT_LABELS) as OrderSlot[];
const STATES = Object.keys(ORDER_STATE_LABELS) as OrderState[];

export interface OrderListFilters {
  slot: OrderSlot;
  states: OrderState[];
}

export const DEFAULT_ORDER_LIST_FILTERS: OrderListFilters = { slot: "tous", states: [] };

/** URL → filters panel state (`?creneau=aujourdhui&etat=a-preparer,incident`); unknown values are dropped. */
export function parseOrderListFilters(creneau: string | undefined, etat: string | undefined): OrderListFilters {
  const slot = SLOTS.includes(creneau as OrderSlot) ? (creneau as OrderSlot) : "tous";
  const states = STATES.filter((state) => (etat ?? "").split(",").includes(state));
  return { slot, states };
}

/** How many panel filters differ from the defaults (the filter button's badge). */
export function countActiveOrderListFilters(filters: OrderListFilters): number {
  return (filters.slot === "tous" ? 0 : 1) + filters.states.length;
}

/** The Commandes URL for a tab + panel filters, dropping defaults. */
export function buildOrdersHref(base: string, filter: OrderFilter, filters: OrderListFilters): string {
  const params = new URLSearchParams();
  if (filter !== "toutes") params.set("filtre", filter);
  if (filters.slot !== "tous") params.set("creneau", filters.slot);
  if (filters.states.length > 0) params.set("etat", filters.states.join(","));
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

/** The page numbers to show around the current one ("1 2 3", "1 … 4 5 6 … 12"); null = an ellipsis. */
export function paginationRange(current: number, pageCount: number): Array<number | null> {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const pages = new Set([1, pageCount, current - 1, current, current + 1].filter((page) => page >= 1 && page <= pageCount));
  const sorted = [...pages].sort((a, b) => a - b);
  return sorted.flatMap((page, index) => (index > 0 && page - sorted[index - 1] > 1 ? [null, page] : [page]));
}

export function parseOrderFilter(value: string | undefined): OrderFilter {
  if (value && value in ORDER_FILTER_CONFIG) return value as OrderFilter;
  return "toutes";
}

/**
 * `a-accepter`/`a-preparer`/`en-preparation` are all surfaced under the "À préparer"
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
  /** When it was marked ready. */
  readyAtIso?: string;
  /** When it was handed over or cancelled. */
  closedAtIso?: string;
  /** First name of the member who handed it over. */
  handedOverBy?: string;
  /** The shop's photo of the packed order (optional proof). */
  packingPhoto?: { src: string; takenAtIso: string };
  /** Status "a-accepter": past this instant, the order is cancelled if nobody accepted it. */
  acceptanceDeadlineIso?: string;
  /** Closed because nobody accepted it in time (cancelledBy SYSTEM). */
  acceptanceExpired?: boolean;
}

/** What the counter must know about payment: card orders are charged automatically at handover (available items only). */
export function merchantPaymentLabel(order: Pick<MerchantOrder, "paymentMethod" | "paymentStatus"> & { status?: OrderStatus }): string {
  // Handed over = settled at the counter (apps/api marks it paid).
  if (order.paymentMethod !== "ONLINE") return order.status === "termine" ? "Réglé sur place" : "À régler sur place";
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
export function closedOrderLabel(order: Pick<MerchantOrder, "cancelledBy" | "acceptanceExpired">): string {
  if (order.cancelledBy === "CUSTOMER") return "Annulée par le client";
  if (order.acceptanceExpired) return "Annulée (non acceptée à temps)";
  if (order.cancelledBy === "SYSTEM") return "Expirée (non retirée)";
  return "Refusée";
}

/** Pure, testable — the one place that turns a filter chip into a predicate (rule O: no per-screen `if` scattered across views). */
export function matchesOrderFilter(order: MerchantOrder, filter: OrderFilter): boolean {
  switch (filter) {
    case "toutes":
      return true;
    case "a-preparer":
      return order.status === "a-accepter" || order.status === "a-preparer" || order.status === "en-preparation";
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

/** "Aujourd'hui, 14h30" / "Hier, 17h45" / "Demain, 9h00" / "24 oct., 16h45" — Paris days, `now` injected. */
export function formatOrderDayTime(iso: string, now: Date): string {
  const day = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const date = new Date(iso);
  const diff = Math.round((Date.parse(day(date)) - Date.parse(day(now))) / 86_400_000);
  const time = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(date).replace(":", "h");
  const label =
    diff === 0
      ? "Aujourd'hui"
      : diff === -1
        ? "Hier"
        : diff === 1
          ? "Demain"
          : new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" }).format(date);
  return `${label}, ${time}`;
}

/** Articles of the order (lines) and units (quantities) — "4 articles, 12 unités". */
export function countOrderUnits(order: Pick<MerchantOrder, "items">): number {
  return order.items.reduce((total, item) => total + item.quantity, 0);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count > 1 ? plural : singular}`;
}

/** What was ordered, unavailable articles included — shown struck through on a closed-without-handover order. */
export function computeOrderedTotal(order: Pick<MerchantOrder, "items">): number {
  return order.items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
}

export interface PackingProgress {
  packed: number;
  total: number;
  percent: number;
}

/** Over the articles to hand over: one marked unavailable is neither packed nor waited for. */
export function computePackingProgress(order: Pick<MerchantOrder, "items">): PackingProgress {
  const available = order.items.filter((item) => item.isAvailable);
  const total = available.length;
  const packed = available.filter((item) => item.isPacked).length;
  return { packed, total, percent: total === 0 ? 0 : Math.round((packed / total) * 100) };
}

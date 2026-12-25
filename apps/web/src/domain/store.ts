import type { MerchantServiceDto } from "@42markets/contracts";

import type { Coordinates } from "./geolocation";

export type BadgeTone = "pink" | "gold" | "cream" | "orange" | "wine" | "danger" | "success";

export interface Promo {
  label: string;
  icon?: string;
  tone: BadgeTone;
}

/** `noHours`: the shop never filled in its opening hours — shown as such, not as a permanent "Fermé". */
export type StoreStatus = { kind: "open" } | { kind: "closed"; opensAt?: string; noHours?: true };

export const NO_OPENING_HOURS_LABEL = "Horaires non renseignés";

/** Why a shop takes no order right now, as told to customers (banners, cart). */
export const ORDERS_UNAVAILABLE_NO_HOURS_MESSAGE = "Commande indisponible : horaires non renseignés.";

/**
 * Pickup line of a shop card: no pickup delay is promised when the shop
 * can't take an order — no opening hours means no pickup slot at all, and the
 * API refuses orders (`acceptsOrders` false) for paused shops and for those.
 */
export function getStorePickupLine(store: Pick<Store, "acceptsOrders" | "status">, pickupTime: string): string {
  if (store.status.kind === "closed" && store.status.noHours) return "Commande indisponible";
  if (store.acceptsOrders === false) return "Commandes en pause";
  return `Retrait ${pickupTime}`;
}

/** Colour of the status word: green open, red closed, neutral when the shop never set hours (nothing to be "closed" about). */
export function getStatusToneClass(status: StoreStatus): string {
  if (status.kind === "open") return "text-mk-forest";
  return status.noHours ? "text-mk-muted" : "text-mk-red";
}

export interface Store {
  id: string;
  href: string;
  name: string;
  image: { src: string; alt: string; fit?: "cover" | "contain" };
  rating: number;
  /** Fallback distance (header's default "42000, Saint-Étienne" postal code) — used when the consumer's real position isn't available. See `withComputedDistance`. */
  distanceMeters: number;
  /** Real-world coordinates (Saint-Étienne, FR) — lets the home page compute a genuine distance from the consumer's own `navigator.geolocation` position instead of relying on `distanceMeters` alone. */
  coordinates: Coordinates;
  status: StoreStatus;
  description: string;
  pickupMinutes: number;
  promo?: Promo;
  /** Saint-Étienne neighborhood — a coarse filter tag for the "Toutes les épiceries" listing, not a claimed postal address (see `StoreDetail.address`, which stays unset rather than invented). */
  neighborhood: string;
  /** The real commune this épicerie operates in — every current store is "Saint-Étienne"; lets `filterStoresByCity` honestly empty the list when the header's city picker is set to another real commune with no store data yet, instead of silently ignoring the pick. */
  city: string;
  /** False while the shop paused new orders (Click & Collect unavailable). Absent = takes orders. */
  acceptsOrders?: boolean;
  /** In-store services the shop declared. */
  services?: MerchantServiceDto[];
  /** Origins of its products on sale, most frequent first. */
  origins?: string[];
}

/** Short labels for the store card tags and the home filters (Figma wording). */
/** The service filters offered to customers (Figma: 4). Click & Collect = the shop takes orders right now (not paused, hours set). */
export type StoreServiceFilter = "click-collect" | "point-relais-colis" | "transfert-argent" | "envoi-colis";
export const STORE_SERVICE_FILTERS: StoreServiceFilter[] = ["click-collect", "point-relais-colis", "transfert-argent", "envoi-colis"];
export const STORE_SERVICE_FILTER_LABELS: Record<StoreServiceFilter, string> = {
  "click-collect": "Click & Collect",
  "point-relais-colis": "Relais Colis",
  "transfert-argent": "Transfert d'argent",
  "envoi-colis": "Envoi de colis",
};
export function storeOffersService(store: Pick<Store, "acceptsOrders" | "services">, service: StoreServiceFilter): boolean {
  return service === "click-collect" ? store.acceptsOrders !== false : (store.services?.includes(service) ?? false);
}

export const STORE_SERVICE_SHORT_LABELS: Record<MerchantServiceDto, string> = {
  "point-relais-colis": "Relais Colis",
  "transfert-argent": "Transfert d'argent",
  "envoi-colis": "Envoi de colis",
  "boucherie-halal": "Boucherie halal",
  cosmetiques: "Cosmétiques",
};

/** "Ouvert" / "Fermé (Ouvre à {opensAt})" / "Fermé". */
export function getStatusLabel(status: StoreStatus): string {
  if (status.kind === "open") return "Ouvert";
  if (status.noHours) return NO_OPENING_HOURS_LABEL;
  return status.opensAt ? `Fermé (Ouvre à ${status.opensAt})` : "Fermé";
}

/**
 * Filler text a shop left in its description ("Lorem ipsum…"): not shown to
 * customers, so a card says nothing rather than something meaningless.
 */
export function isPlaceholderText(text: string): boolean {
  return /\blorem\s+ipsum\b/i.test(text);
}

import type { MerchantServiceDto } from "@42markets/contracts";

import type { Coordinates } from "./geolocation";

export type BadgeTone = "pink" | "gold" | "cream" | "orange" | "wine" | "danger" | "success";

export interface Promo {
  label: string;
  icon?: string;
  tone: BadgeTone;
}

export type StoreStatus = { kind: "open" } | { kind: "closed"; opensAt?: string };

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
  return status.opensAt ? `Fermé (Ouvre à ${status.opensAt})` : "Fermé";
}

/**
 * Filler text a shop left in its description ("Lorem ipsum…"): not shown to
 * customers, so a card says nothing rather than something meaningless.
 */
export function isPlaceholderText(text: string): boolean {
  return /\blorem\s+ipsum\b/i.test(text);
}

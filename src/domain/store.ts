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
}

/** "Ouvert" / "Fermé (Ouvre à {opensAt})" / "Fermé". */
export function getStatusLabel(status: StoreStatus): string {
  if (status.kind === "open") return "Ouvert";
  return status.opensAt ? `Fermé (Ouvre à ${status.opensAt})` : "Fermé";
}

import type { Coordinates } from "@/src/domain/geolocation";
import { NO_OPENING_HOURS_LABEL, ORDERS_UNAVAILABLE_NO_HOURS_MESSAGE, type StoreStatus } from "@/src/domain/store";
import type { Media } from "@/src/domain/store-merchandising";
import { parisClock } from "@/src/lib/paris-time";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface StoreDetail {
  id: string;
  name: string;
  isIndependent: boolean;
  /** No published rating while no review system exists (`reviewCount` 0 = none). */
  rating: { average: number; reviewCount: number };
  /** For a real distance from the visitor (see `UserDistance`) — never a distance from a default point. */
  coordinates: Coordinates;
  /** Absent until the shop has filled in its public contact details — omitted rather than invented. */
  phone?: string;
  address?: { street: string; city: string };
  openingHours: Partial<Record<Weekday, { open: string; close: string }>>;
  /** `fit` carries through from the shop's `image.fit` for stores whose image is a logo mark rather than a photo — `Media` itself stays photo-shaped for every other consumer. */
  image: Media & { fit?: "cover" | "contain" };
  /** False while the shop paused new orders (still listed, checkout refused). Absent = takes orders. */
  acceptsOrders?: boolean;
  /** Announced pickup delay ("Retrait 15 min"). */
  pickupMinutes?: number;
}

/** The narrower shape Checkout relies on — it only ever renders a store whose contact details are known, so its components can assume `phone`/`address` are always present instead of guarding against the general case. */
export type StoreDetailWithContact = StoreDetail & { phone: string; address: { street: string; city: string } };

export interface OpeningStatus {
  isOpen: boolean;
  label: string;
}


function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** False when the shop never filled in a single opening day — nothing to say "Fermé" about. */
export function hasOpeningHours(hours: StoreDetail["openingHours"]): boolean {
  return Object.values(hours).some(Boolean);
}

/** The notice shown on a shop that takes no order, or null — no hours (nothing to book) before a merchant's pause. */
export function getOrdersUnavailableMessage(store: Pick<StoreDetail, "name" | "openingHours" | "acceptsOrders">): string | null {
  if (!hasOpeningHours(store.openingHours)) return ORDERS_UNAVAILABLE_NO_HOURS_MESSAGE;
  if (store.acceptsOrders === false) return `${store.name} ne prend pas de nouvelles commandes pour le moment.`;
  return null;
}

/** "Ouvert • Ferme à 19h30" / "Fermé • Ouvre à 08h00" / "Fermé" (no hours for today). */
export function getOpeningStatus(hours: StoreDetail["openingHours"], now: Date): OpeningStatus {
  const clock = parisClock(now);
  const today = hours[clock.weekday];
  if (!hasOpeningHours(hours)) return { isOpen: false, label: NO_OPENING_HOURS_LABEL };
  if (!today) return { isOpen: false, label: "Fermé" };

  const nowMinutes = clock.minutesOfDay;
  const isOpen = nowMinutes >= toMinutes(today.open) && nowMinutes < toMinutes(today.close);
  const label = isOpen
    ? `Ouvert • Ferme à ${today.close.replace(":", "h")}`
    : `Fermé • Ouvre à ${today.open.replace(":", "h")}`;
  return { isOpen, label };
}

/** Figma's store identity card: "OUVERT · 19H30" (closing time) / "FERMÉ · OUVRE À 08H00" / "FERMÉ" — same clock and schedule as `getOpeningStatus`. */
export function getCompactOpeningLabel(hours: StoreDetail["openingHours"], now: Date): OpeningStatus {
  const clock = parisClock(now);
  const today = hours[clock.weekday];
  const status = getOpeningStatus(hours, now);
  if (!hasOpeningHours(hours)) return { isOpen: false, label: NO_OPENING_HOURS_LABEL.toUpperCase() };
  if (!today) return { isOpen: false, label: "FERMÉ" };
  if (status.isOpen) return { isOpen: true, label: `OUVERT · ${today.close.replace(":", "H")}` };
  return clock.minutesOfDay < toMinutes(today.open)
    ? { isOpen: false, label: `FERMÉ · OUVRE À ${today.open.replace(":", "H")}` }
    : { isOpen: false, label: "FERMÉ" };
}

/** Opens Google Maps directions to the store's address in a new tab. Callers only have an address to pass once they've already checked it's present. */
export function buildDirectionsUrl(address: NonNullable<StoreDetail["address"]>): string {
  const query = encodeURIComponent(`${address.street}, ${address.city}`);
  return `https://www.google.com/maps/dir/?api=1&destination=${query}`;
}

/**
 * N1 (2026-11-17 UAT): a real, auto-displayed map — no API key and no new
 * mapping library needed (rule 11), just Google's classic iframe-embed
 * endpoint geocoding the store's own real address live, the same address
 * `buildDirectionsUrl` already uses.
 */
export function buildMapEmbedUrl(address: NonNullable<StoreDetail["address"]>): string {
  const query = encodeURIComponent(`${address.street}, ${address.city}`);
  return `https://maps.google.com/maps?q=${query}&output=embed`;
}

/** Normalizes a French phone number (spaces, dots) into a dialable `tel:` URL. */
export function buildTelUrl(phone: string): string {
  return `tel:${phone.replace(/[\s.]/g, "")}`;
}

/**
 * The listing card's coarse `StoreStatus`, derived from the same weekly
 * schedule as the fiche boutique's `getOpeningStatus` (same Paris clock),
 * so both always agree. "Ouvre à 14h" only when today's opening is still
 * ahead; after closing time, or on a day off, it's a plain "Fermé".
 */
export function getStoreStatus(hours: StoreDetail["openingHours"], now: Date): StoreStatus {
  if (!hasOpeningHours(hours)) return { kind: "closed", noHours: true };
  const clock = parisClock(now);
  const today = hours[clock.weekday];
  if (!today) return { kind: "closed" };

  const nowMinutes = clock.minutesOfDay;
  if (nowMinutes >= toMinutes(today.open) && nowMinutes < toMinutes(today.close)) return { kind: "open" };
  if (nowMinutes < toMinutes(today.open)) return { kind: "closed", opensAt: today.open.replace(":", "h").replace(/h00$/, "h") };
  return { kind: "closed" };
}

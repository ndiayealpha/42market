import type { Coordinates } from "@/src/domain/geolocation";
import { getDistanceMeters } from "@/src/domain/geolocation";
import type { UserPlace } from "@/src/domain/user-location";

/** A shop beyond the visitor's radius: how far it is from their place. */
export interface StoreOutOfReach {
  distanceKm: number;
  radiusKm: number;
  /** "de Rennes (35000)" / "de vous" (a position without a town). */
  fromLabel: string;
}

/**
 * Null when the shop is within the radius of the header's place — only a
 * shop out of reach (reached through a shared link, a favorite, a recipe…)
 * gets a warning: nothing forbids ordering there, but the visitor must know
 * the pickup is that far.
 */
export function storeOutOfReach(place: UserPlace, radiusKm: number, store: Coordinates): StoreOutOfReach | null {
  const distanceKm = getDistanceMeters(place.coordinates, store) / 1000;
  if (distanceKm <= radiusKm) return null;
  return { distanceKm, radiusKm, fromLabel: place.city ? `de ${place.label}` : "de vous" };
}

/** "Cette épicerie est à 412 km de Rennes (35000), hors de votre rayon de 20 km." */
export function formatOutOfReach(reach: StoreOutOfReach, storeName?: string): string {
  const km = reach.distanceKm >= 10 ? Math.round(reach.distanceKm).toLocaleString("fr-FR") : reach.distanceKm.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return `${storeName ?? "Cette épicerie"} est à ${km} km ${reach.fromLabel}, hors de votre rayon de ${reach.radiusKm} km.`;
}

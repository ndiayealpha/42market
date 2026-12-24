import { DEFAULT_SEARCH_RADIUS_KM, SEARCH_RADIUS_OPTIONS_KM } from "@42markets/contracts";

import type { Coordinates } from "./geolocation";

/**
 * The place the visitor searches around: picked in the header's location
 * picker (a commune, postal code or address found by the place search, or
 * the browser's own position). Shops are filtered by real distance from
 * `coordinates`, never by matching a city name.
 */
export interface UserPlace {
  /** What the header shows: "Saint-Étienne (42000)", an address, or "Autour de moi". */
  label: string;
  /** Empty for "Autour de moi" (the browser gives a position, not a town). */
  city: string;
  postalCode: string;
  coordinates: Coordinates;
}

/** Until the visitor picks a place: Saint-Étienne's center, where the network starts. */
export const DEFAULT_PLACE: UserPlace = {
  label: "Saint-Étienne (42000)",
  city: "Saint-Étienne",
  postalCode: "42000",
  coordinates: { latitude: 45.4397, longitude: 4.3872 },
};

export const DEFAULT_CITY = DEFAULT_PLACE.city;
export const DEFAULT_RADIUS_KM = DEFAULT_SEARCH_RADIUS_KM;
export const RADIUS_OPTIONS_KM = SEARCH_RADIUS_OPTIONS_KM;

export const CURRENT_POSITION_LABEL = "Autour de moi";

/** "Rayon 5 km" — same label shown in the header pill and the picker's own options. */
export function formatRadiusLabel(radiusKm: number): string {
  return `Rayon ${radiusKm} km`;
}

/** The header pill's place: the town when known, else the place's own label. */
export function formatPlaceShortLabel(place: UserPlace): string {
  return place.city || place.label;
}

/** "à moins de 5 km de Saint-Étienne (42000)" / "à moins de 5 km de vous". */
export function formatSearchArea(place: UserPlace, radiusKm: number): string {
  return `à moins de ${radiusKm} km ${place.city ? `de ${place.label}` : "de vous"}`;
}

/** "à Rennes" / "près de chez vous" (a position or an address without a town) — titles like "Où retirer … à Rennes ?". */
export function formatPlaceArea(place: UserPlace): string {
  return place.city ? `à ${place.city}` : "près de chez vous";
}

/** "42000, FR" — France-only, so the country suffix is always the same. */
export function formatLocationLabel(postalCode: string): string {
  return `${postalCode}, FR`;
}

/** 5 digits — the waitlist's postal code when the place didn't give one. */
export function isValidFrenchPostalCode(value: string): boolean {
  return /^\d{5}$/.test(value.trim());
}

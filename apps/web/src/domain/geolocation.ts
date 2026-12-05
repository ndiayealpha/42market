export interface Coordinates {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance between two real coordinates (haversine formula) —
 * genuine arithmetic from the device's own position, never a fabricated
 * figure. Used to turn a store's fixed `coordinates` into a live
 * `distanceMeters` once the consumer's real position is known (see
 * `withComputedDistance` in `store-listing.ts`).
 */
export function getDistanceMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
}

/** Meters from the visitor to a store, or `null` when either position is unknown — never a guessed figure. */
export function distanceFromUser(user: Coordinates | null | undefined, store: Coordinates | null | undefined): number | null {
  if (!user || !store) return null;
  return Math.round(getDistanceMeters(user, store));
}

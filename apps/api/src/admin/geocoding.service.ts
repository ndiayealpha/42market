import { Injectable, Logger } from "@nestjs/common";
import type { GeoPlaceDto } from "@42markets/contracts";

export interface GeocodedPoint {
  latitude: number;
  longitude: number;
  /** BAN's confidence, 0–1. */
  score: number;
  label: string;
}

/** Below this, the match is more likely a different street than a typo. */
const MIN_SCORE = 0.5;
const PLACE_CACHE_TTL_MS = 24 * 3_600_000;
const PLACE_CACHE_MAX = 1_000;

/**
 * Address → map position, through the Base Adresse Nationale (the French
 * government's address register, served by IGN's Géoplateforme; same GeoJSON
 * format as the former api-adresse.data.gouv.fr). Free, no key. Sent: a
 * shop's business address, or the place a visitor types in the location
 * picker (proxied: never their IP). `GEOCODING_URL` overrides the endpoint.
 */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly url = process.env.GEOCODING_URL ?? "https://data.geopf.fr/geocodage/search";

  private readonly placeCache = new Map<string, { at: number; places: GeoPlaceDto[] }>();

  /**
   * The location picker's suggestions (communes, postal codes, addresses).
   * Cached a day in memory — the same few towns are typed over and over.
   * Empty when the service is down: the visitor can still use their position.
   */
  async searchPlaces(query: string): Promise<GeoPlaceDto[]> {
    const key = query.trim().toLowerCase();
    const cached = this.placeCache.get(key);
    if (cached && Date.now() - cached.at < PLACE_CACHE_TTL_MS) return cached.places;

    const params = new URLSearchParams({ q: key, limit: "6", index: "address", autocomplete: "1" });
    try {
      const response = await fetch(`${this.url}?${params}`, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = (await response.json()) as {
        features?: Array<{ geometry: { coordinates: [number, number] }; properties: { label: string; postcode?: string; city?: string } }>;
      };
      const places = (json.features ?? []).flatMap((feature) => {
        const { label, postcode, city } = feature.properties;
        if (!postcode || !city) return [];
        const [longitude, latitude] = feature.geometry.coordinates;
        return [{ label: label === city ? `${city} (${postcode})` : label, postalCode: postcode, city, latitude, longitude }];
      });
      if (this.placeCache.size >= PLACE_CACHE_MAX) this.placeCache.delete(this.placeCache.keys().next().value as string);
      this.placeCache.set(key, { at: Date.now(), places });
      return places;
    } catch (error) {
      this.logger.warn(`Place search failed: ${(error as Error).message}`);
      return [];
    }
  }

  /** Null when the address can't be placed confidently (or the service is down) — the caller asks for coordinates instead. */
  async geocode(address: { street: string | null; postalCode: string | null; city: string }): Promise<GeocodedPoint | null> {
    const params = new URLSearchParams({ q: [address.street, address.postalCode, address.city].filter(Boolean).join(" "), limit: "1", index: "address" });
    if (address.postalCode) params.set("postcode", address.postalCode);
    try {
      const response = await fetch(`${this.url}?${params}`, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = (await response.json()) as { features?: Array<{ geometry: { coordinates: [number, number] }; properties: { score: number; label: string } }> };
      const best = json.features?.[0];
      if (!best || best.properties.score < MIN_SCORE) return null;
      const [longitude, latitude] = best.geometry.coordinates;
      return { latitude, longitude, score: best.properties.score, label: best.properties.label };
    } catch (error) {
      this.logger.warn(`Geocoding failed: ${(error as Error).message}`);
      return null;
    }
  }
}

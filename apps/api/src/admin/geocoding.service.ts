import { Injectable, Logger } from "@nestjs/common";

export interface GeocodedPoint {
  latitude: number;
  longitude: number;
  /** BAN's confidence, 0–1. */
  score: number;
  label: string;
}

/** Below this, the match is more likely a different street than a typo. */
const MIN_SCORE = 0.5;

/**
 * Address → map position, through the Base Adresse Nationale (the French
 * government's address register, served by IGN's Géoplateforme; same GeoJSON
 * format as the former api-adresse.data.gouv.fr). Free, no key. Only a
 * shop's business address is ever sent. `GEOCODING_URL` overrides the endpoint.
 */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly url = process.env.GEOCODING_URL ?? "https://data.geopf.fr/geocodage/search";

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

import { Injectable, Logger } from "@nestjs/common";
import type { CommuneDto, CommunesQuery } from "@42markets/contracts";

const CACHE_TTL_MS = 24 * 3_600_000;
const CACHE_MAX = 1_000;
const NAME_LIMIT = 8;

/**
 * Communes ↔ postal codes, from the government's "API Découpage
 * administratif" (geo.api.gouv.fr) — public data, free, no key. Sent: a
 * postal code or the start of a town's name (from this server: never the
 * visitor's IP). `COMMUNES_URL` overrides the endpoint. Null when the
 * service is down: the form then accepts what was typed.
 */
@Injectable()
export class CommunesService {
  private readonly logger = new Logger(CommunesService.name);
  private readonly url = process.env.COMMUNES_URL ?? "https://geo.api.gouv.fr/communes";
  private readonly cache = new Map<string, { at: number; communes: CommuneDto[] }>();

  async search(query: CommunesQuery): Promise<CommuneDto[] | null> {
    const key = query.postalCode ? `cp:${query.postalCode}` : `nom:${(query.name ?? "").toLowerCase()}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.communes;

    const params = new URLSearchParams({ fields: "nom,codesPostaux", format: "json" });
    if (query.postalCode) params.set("codePostal", query.postalCode);
    else {
      params.set("nom", query.name ?? "");
      params.set("boost", "population");
      params.set("limit", String(NAME_LIMIT));
    }
    try {
      const response = await fetch(`${this.url}?${params}`, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = (await response.json()) as Array<{ nom?: string; codesPostaux?: string[] }>;
      const communes = json.flatMap((commune) =>
        commune.nom && commune.codesPostaux?.length ? [{ name: commune.nom, postalCodes: [...commune.codesPostaux].sort() }] : []
      );
      if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string);
      this.cache.set(key, { at: Date.now(), communes });
      return communes;
    } catch (error) {
      this.logger.warn(`Communes search failed: ${(error as Error).message}`);
      return null;
    }
  }

  /** The commune a point falls in (with its center), or null — down service included. */
  async findAt(point: { latitude: number; longitude: number }): Promise<(CommuneDto & { center: { latitude: number; longitude: number } | null }) | null> {
    const params = new URLSearchParams({ lat: String(point.latitude), lon: String(point.longitude), fields: "nom,codesPostaux,centre", format: "json" });
    try {
      const response = await fetch(`${this.url}?${params}`, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const [commune] = (await response.json()) as Array<{ nom?: string; codesPostaux?: string[]; centre?: { coordinates?: [number, number] } }>;
      if (!commune?.nom || !commune.codesPostaux?.length) return null;
      const [longitude, latitude] = commune.centre?.coordinates ?? [];
      return {
        name: commune.nom,
        postalCodes: [...commune.codesPostaux].sort(),
        center: latitude !== undefined && longitude !== undefined ? { latitude, longitude } : null,
      };
    } catch (error) {
      this.logger.warn(`Commune lookup failed: ${(error as Error).message}`);
      return null;
    }
  }
}

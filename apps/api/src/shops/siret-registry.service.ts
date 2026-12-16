import { Injectable, Logger } from "@nestjs/common";
import type { SiretCheckDto } from "@42markets/contracts";

const CACHE_TTL_MS = 3_600_000;
const CACHE_MAX = 500;

interface RegistryEstablishment {
  siret: string;
  etat_administratif?: string;
  code_postal?: string | null;
  libelle_commune?: string | null;
  liste_enseignes?: string[] | null;
}

interface RegistryCompany {
  nom_complet?: string;
  siege?: RegistryEstablishment;
  matching_etablissements?: RegistryEstablishment[];
}

/** Sirene hides some fields of non-public establishments behind this marker. */
function visible(value: string | null | undefined): string | null {
  return value && !value.includes("NON-DIFFUSIBLE") ? value : null;
}

/**
 * Checks a SIRET against the national company register (Sirene), through
 * the government's "Recherche d'entreprises" API — public data, free, no key.
 * Sent: the SIRET only (from this server: never the applicant's IP).
 * `SIRET_REGISTRY_URL` overrides the endpoint.
 */
@Injectable()
export class SiretRegistryService {
  private readonly logger = new Logger(SiretRegistryService.name);
  private readonly url = process.env.SIRET_REGISTRY_URL ?? "https://recherche-entreprises.api.gouv.fr/search";
  private readonly cache = new Map<string, { at: number; check: SiretCheckDto }>();

  async check(siret: string): Promise<SiretCheckDto> {
    const cached = this.cache.get(siret);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.check;

    const params = new URLSearchParams({ q: siret, page: "1", per_page: "5" });
    let check: SiretCheckDto;
    try {
      const response = await fetch(`${this.url}?${params}`, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = (await response.json()) as { results?: RegistryCompany[] };
      check = toCheck(siret, json.results ?? []);
    } catch (error) {
      this.logger.warn(`SIRET check failed: ${(error as Error).message}`);
      // Not cached: the next attempt may reach the register.
      return { status: "unavailable" };
    }
    if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string);
    this.cache.set(siret, { at: Date.now(), check });
    return check;
  }
}

/** The register's full-text search can return neighbours: only an exact SIRET match counts. */
export function toCheck(siret: string, companies: RegistryCompany[]): SiretCheckDto {
  for (const company of companies) {
    const establishment = [...(company.matching_etablissements ?? []), ...(company.siege ? [company.siege] : [])].find((candidate) => candidate.siret === siret);
    if (!establishment) continue;
    const brand = establishment.liste_enseignes?.find(Boolean);
    const name = [company.nom_complet, brand && brand !== company.nom_complet ? `(${brand})` : null].filter(Boolean).join(" ") || siret;
    if (establishment.etat_administratif !== "A") return { status: "closed", name };
    return { status: "active", name, postalCode: visible(establishment.code_postal), city: visible(establishment.libelle_commune) };
  }
  return { status: "not-found" };
}

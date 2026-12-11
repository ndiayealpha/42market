import type { Media } from "@/src/domain/store-merchandising";

/** The one region taxonomy shared by "Mes terroirs de cœur" (Profil) and the Favoris terroir filter chips — a single source, never duplicated. `asie` added for the Favoris "Recettes" tab's terroir chips. */
export type TerroirRegionSlug = "afrique-ouest" | "caraibes-ocean-indien" | "maghreb" | "asie";

export const TERROIR_REGION_CONFIG: Record<TerroirRegionSlug, { label: string }> = {
  "afrique-ouest": { label: "Afrique de l'Ouest" },
  "caraibes-ocean-indien": { label: "Caraïbes & Océan Indien" },
  maghreb: { label: "Maghreb" },
  asie: { label: "Asie" },
};

export interface Terroir {
  id: string;
  country: string;
  region: TerroirRegionSlug;
  /** "Dakar • Saint-Louis" — pre-joined, the maquette never shows a raw list. */
  citiesLabel: string;
  /** At most 2 are shown; callers slice if a mock ever provides more. */
  productTags: string[];
  isActive: boolean;
  image: Media;
}

/** Countries (as written in a product's `origin`) → the shared region taxonomy. An origin outside it (e.g. "Loire (42)") has no region. */
const REGION_BY_COUNTRY: Record<string, TerroirRegionSlug> = {
  senegal: "afrique-ouest", mali: "afrique-ouest", "cote d'ivoire": "afrique-ouest", guinee: "afrique-ouest", ghana: "afrique-ouest",
  togo: "afrique-ouest", benin: "afrique-ouest", "burkina faso": "afrique-ouest", nigeria: "afrique-ouest",
  martinique: "caraibes-ocean-indien", guadeloupe: "caraibes-ocean-indien", haiti: "caraibes-ocean-indien", "la reunion": "caraibes-ocean-indien",
  reunion: "caraibes-ocean-indien", madagascar: "caraibes-ocean-indien", maurice: "caraibes-ocean-indien", comores: "caraibes-ocean-indien",
  maroc: "maghreb", algerie: "maghreb", tunisie: "maghreb",
  vietnam: "asie", thailande: "asie", chine: "asie", inde: "asie", "sri lanka": "asie",
};

export function terroirRegionFromOrigin(origin: string | null | undefined): TerroirRegionSlug | undefined {
  if (!origin) return undefined;
  const key = origin.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return REGION_BY_COUNTRY[key];
}

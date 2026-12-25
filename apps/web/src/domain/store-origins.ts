import type { Store } from "./store";

/** A product origin of the shops around, with the number of shops carrying it. */
export interface OriginOption {
  origin: string;
  /** Distinct shops carrying at least one product of this origin. */
  count: number;
}

export type OriginContinent = "afrique" | "amerique" | "asie" | "europe" | "oceanie" | "autres";

export const ORIGIN_CONTINENT_LABELS: Record<OriginContinent, string> = {
  afrique: "Afrique",
  amerique: "Amérique",
  asie: "Asie",
  europe: "Europe",
  oceanie: "Océanie",
  autres: "Autres origines",
};

/** Display order among continents with the same number of shops. */
const CONTINENT_ORDER: OriginContinent[] = ["afrique", "amerique", "asie", "europe", "oceanie", "autres"];

/**
 * Country → continent, an objective static table (French names as the products
 * carry them, a few common aliases). A transcontinental country sits where the
 * usual atlas puts it (Turquie, Géorgie, Arménie, Azerbaïdjan: Asie; Russie,
 * Chypre: Europe), overseas territories on their own continent (Guadeloupe →
 * Amérique, La Réunion → Afrique). An origin missing from the table is listed
 * under "Autres origines", never guessed.
 */
const CONTINENT_COUNTRIES: Record<Exclude<OriginContinent, "autres">, string[]> = {
  afrique: [
    "Afrique du Sud", "Algérie", "Angola", "Bénin", "Botswana", "Burkina Faso", "Burundi", "Cameroun", "Cap-Vert", "Centrafrique",
    "République centrafricaine", "Comores", "Congo", "RD Congo", "RDC", "République démocratique du Congo", "Congo-Kinshasa",
    "Congo (RDC)", "Congo-Brazzaville", "République du Congo", "Côte d'Ivoire", "Djibouti", "Égypte", "Érythrée", "Eswatini",
    "Éthiopie", "Gabon", "Gambie", "Ghana", "Guinée", "Guinée-Bissau", "Guinée équatoriale", "Kenya", "Lesotho", "Liberia",
    "Libye", "Madagascar", "Malawi", "Mali", "Maroc", "Maurice", "Mauritanie", "Mayotte", "Mozambique", "Namibie", "Niger",
    "Nigeria", "Ouganda", "Rwanda", "Sao Tomé-et-Principe", "Sénégal", "Seychelles", "Sierra Leone", "Somalie", "Soudan",
    "Soudan du Sud", "Tanzanie", "Tchad", "Togo", "Tunisie", "Zambie", "Zimbabwe", "La Réunion", "Réunion",
  ],
  amerique: [
    "Argentine", "Barbade", "Belize", "Bolivie", "Brésil", "Canada", "Chili", "Colombie", "Costa Rica", "Cuba", "Dominique",
    "République dominicaine", "Équateur", "États-Unis", "Guadeloupe", "Guatemala", "Guyana", "Guyane", "Guyane française", "Haïti",
    "Honduras", "Jamaïque", "Martinique", "Mexique", "Nicaragua", "Panama", "Paraguay", "Pérou", "Porto Rico", "Saint-Martin",
    "Sainte-Lucie", "Salvador", "Suriname", "Trinité-et-Tobago", "Uruguay", "Venezuela", "Antilles",
  ],
  asie: [
    "Afghanistan", "Arabie saoudite", "Arménie", "Azerbaïdjan", "Bahreïn", "Bangladesh", "Bhoutan", "Birmanie", "Myanmar",
    "Brunei", "Cambodge", "Chine", "Corée", "Corée du Nord", "Corée du Sud", "Émirats arabes unis", "Géorgie", "Inde",
    "Indonésie", "Irak", "Iran", "Israël", "Japon", "Jordanie", "Kazakhstan", "Kirghizistan", "Koweït", "Laos", "Liban",
    "Malaisie", "Maldives", "Mongolie", "Népal", "Oman", "Ouzbékistan", "Pakistan", "Palestine", "Philippines", "Qatar",
    "Singapour", "Sri Lanka", "Syrie", "Tadjikistan", "Taïwan", "Thaïlande", "Timor oriental", "Turkménistan", "Turquie",
    "Vietnam", "Viêt Nam", "Yémen",
  ],
  europe: [
    "Albanie", "Allemagne", "Andorre", "Autriche", "Belgique", "Biélorussie", "Bosnie-Herzégovine", "Bulgarie", "Chypre", "Corse",
    "Croatie", "Danemark", "Espagne", "Estonie", "Finlande", "France", "Grèce", "Hongrie", "Irlande", "Islande", "Italie",
    "Kosovo", "Lettonie", "Lituanie", "Luxembourg", "Macédoine du Nord", "Malte", "Moldavie", "Monaco", "Monténégro", "Norvège",
    "Pays-Bas", "Pologne", "Portugal", "République tchèque", "Tchéquie", "Roumanie", "Royaume-Uni", "Russie", "Serbie", "Slovaquie",
    "Slovénie", "Suède", "Suisse", "Ukraine",
    // The shops' own local products ("Loire (42)"): France.
    "Loire (42)",
  ],
  oceanie: [
    "Australie", "Fidji", "Îles Salomon", "Nouvelle-Calédonie", "Nouvelle-Zélande", "Papouasie-Nouvelle-Guinée", "Polynésie française",
    "Samoa", "Tahiti", "Tonga", "Vanuatu",
  ],
};

/** "Côte d'Ivoire" / "côte d’ivoire" / "COTE D IVOIRE" → "cote d ivoire". */
function normalizeOrigin(origin: string): string {
  return origin
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const CONTINENT_BY_ORIGIN = new Map<string, OriginContinent>(
  (Object.entries(CONTINENT_COUNTRIES) as [Exclude<OriginContinent, "autres">, string[]][]).flatMap(([continent, countries]) =>
    countries.map((country) => [normalizeOrigin(country), continent] as const)
  )
);

/** The continent an origin belongs to, "autres" when the table does not know it. */
export function continentOfOrigin(origin: string): OriginContinent {
  return CONTINENT_BY_ORIGIN.get(normalizeOrigin(origin)) ?? "autres";
}

/** Every distinct origin across the shops with its number of shops, most shared first then alphabetically — real product origins only. */
export function countStoreOrigins(stores: Pick<Store, "origins">[]): OriginOption[] {
  const counts = new Map<string, number>();
  for (const store of stores) for (const origin of new Set(store.origins ?? [])) counts.set(origin, (counts.get(origin) ?? 0) + 1);
  return [...counts.entries()]
    .map(([origin, count]) => ({ origin, count }))
    .sort((a, b) => b.count - a.count || a.origin.localeCompare(b.origin, "fr"));
}

/** The first `limit` origins, plus the selected ones beyond it so a checked box never disappears from the list. */
export function limitOriginOptions(options: OriginOption[], limit: number, selected: string[] = []): OriginOption[] {
  return options.filter((option, index) => index < limit || selected.includes(option.origin));
}

export interface OriginContinentGroup {
  continent: OriginContinent;
  label: string;
  /** Distinct shops carrying at least one origin of this continent (a shop is counted once, whatever its countries). */
  storeCount: number;
  /** The real countries of the continent, most shared first. */
  origins: OriginOption[];
}

/**
 * "Explorer par origine" as a tree: continent → country, from the shops' real
 * product origins. Continents the shops have no product from are not listed;
 * they come most shared first. (No "peuple" level: nothing in the data
 * carries it.)
 */
export function groupStoreOriginsByContinent(stores: Pick<Store, "origins">[]): OriginContinentGroup[] {
  const groups = new Map<OriginContinent, { origins: OriginOption[]; stores: number }>();
  for (const option of countStoreOrigins(stores)) {
    const continent = continentOfOrigin(option.origin);
    const group = groups.get(continent) ?? { origins: [], stores: 0 };
    group.origins.push(option);
    groups.set(continent, group);
  }
  for (const [continent, group] of groups) {
    group.stores = stores.filter((store) => (store.origins ?? []).some((origin) => continentOfOrigin(origin) === continent)).length;
  }
  return [...groups.entries()]
    .map(([continent, group]) => ({ continent, label: ORIGIN_CONTINENT_LABELS[continent], storeCount: group.stores, origins: group.origins }))
    .sort((a, b) => b.storeCount - a.storeCount || CONTINENT_ORDER.indexOf(a.continent) - CONTINENT_ORDER.indexOf(b.continent));
}

/**
 * The shops carrying a product from any checked origin (`?origine=`), the origins
 * being the shops' own (`originsOf`); no checked origin = every shop.
 */
export function filterStoresByOrigins<T extends { slug: string }>(stores: T[], origins: string[], originsOf: (slug: string) => string[] | undefined): T[] {
  if (origins.length === 0) return stores;
  return stores.filter((store) => origins.some((origin) => originsOf(store.slug)?.includes(origin)));
}

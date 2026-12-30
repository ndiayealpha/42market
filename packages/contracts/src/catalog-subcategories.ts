import { normalizeCatalogSearchText } from "./catalog-products.js";

/**
 * The sub-aisles a reference sheet may be filed under, per aisle slug, as
 * found in the Haudecoeur / Nimba supplier files. An aisle absent here has
 * none yet. The "catalog_subcategories" migration spells out the same list
 * in SQL (a test keeps both in step).
 */
export const CATALOG_SUBCATEGORIES: Readonly<Record<string, readonly string[]>> = {
  assaisonnements: ["Bouillons et cubes", "Huiles alimentaires", "Olives et condiments", "Pâtes et purées de condiments", "Sauces", "Sauces piquantes", "Vinaigres et jus de citron"],
  boissons: ["Alcool", "Boissons maltées", "Boissons sans alcool", "Boissons traditionnelles et exotiques", "Infusions et thés"],
  conserves: ["Conserves de légumes", "Conserves de poissons et fruits de mer", "Conserves de tomates", "Légumes en bocaux", "Plats cuisinés", "Préparations culinaires diverses", "Soupes et préparations salées"],
  epices: ["Épices pures", "Herbes et aromates", "Mélanges d'épices", "Piments", "Poivres", "Sels et assaisonnements secs"],
  feculents: ["Céréales", "Farines et fécules", "Pâtes et nouilles", "Produits dérivés du maïs", "Préparations et spécialités africaines", "Purées et flocons", "Riz", "Semoule de manioc", "Semoules et couscous"],
  fruits: ["Arachides et cacahuètes", "Fruits secs et séchés", "Graines", "Mélanges de fruits secs", "Noix et fruits à coque"],
  "produits-laitiers": ["Laits concentrés", "Laits en poudre", "Laits végétaux", "Préparations culinaires diverses"],
  legumes: ["Légumes secs"],
  "non-alimentaire": ["Autres produits du quotidien"],
  "pains-patisseries": ["Galettes et pains plats"],
  "poissons-fruits-de-mer": ["Secs et fumés", "Surgelés"],
  "snacks-confiseries": ["Chips de plantain", "Chips et snacks salés", "Confiseries", "Confiseries orientales", "Fruits en snacks", "Maïs grillé"],
  viandes: ["Fraîches et surgelées", "Séchées et fumées", "Viandes en conserve"],
  "aides-culinaires": ["Aides à la pâtisserie", "Arômes alimentaires", "Miel", "Préparations culinaires diverses", "Sucres et édulcorants"],
};

/** Other wordings met in the files, per aisle. */
export const CATALOG_SUBCATEGORY_ALIASES: ReadonlyArray<{ categorySlug: string; alias: string; label: string }> = [
  { categorySlug: "boissons", alias: "Infusion", label: "Infusions et thés" },
];

/** Case, accents, curly apostrophes and the plural "s" of each word don't matter. */
function subcategoryKey(value: string): string {
  return normalizeCatalogSearchText(value.replace(/’/g, "'")).replace(/([a-z0-9]{2,})s\b/g, "$1");
}

export function subcategoriesOf(categorySlug: string): readonly string[] {
  return CATALOG_SUBCATEGORIES[categorySlug] ?? [];
}

/** The aisle's canonical label for what was typed; null when the aisle's list has no such entry. */
export function normalizeCatalogSubcategory(categorySlug: string, value: string): string | null {
  const key = subcategoryKey(value);
  const alias = CATALOG_SUBCATEGORY_ALIASES.find((entry) => entry.categorySlug === categorySlug && subcategoryKey(entry.alias) === key);
  if (alias) return alias.label;
  return subcategoriesOf(categorySlug).find((label) => subcategoryKey(label) === key) ?? null;
}

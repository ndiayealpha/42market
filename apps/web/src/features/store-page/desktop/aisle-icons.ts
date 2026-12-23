/**
 * Figma's aisle glyphs (public/figma/store), matched on the aisle slug's
 * start so "poissons-fruits-de-mer" and "poissons" share one. An aisle the
 * maquette has no glyph for falls back to its own photo, then to the grid.
 */
const AISLE_ICONS: ReadonlyArray<[prefix: string, file: string]> = [
  ["fruits", "tangerine"],
  ["legumes", "broccoli"],
  ["viande", "beef"],
  ["poisson", "fish"],
  ["surgele", "snowflake"],
  ["pain", "bread"],
  ["snack", "popcorn"],
  ["boisson", "drink"],
  ["lait", "milk"],
  ["produits-laitiers", "milk"],
  ["epices", "pepper"],
  ["assaisonnement", "seasoning"],
  ["feculent", "sweet-potato"],
  ["epicerie-fine", "salt-pepper"],
  ["bien-etre", "health"],
  ["beaute", "health"],
  ["traiteur", "world-foods"],
];

export const STORE_ICONS = "/figma/store";

export function aisleIconSrc(slug: string): string | null {
  const match = AISLE_ICONS.find(([prefix]) => slug.startsWith(prefix));
  return match ? `${STORE_ICONS}/${match[1]}.svg` : null;
}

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

/** A tint per aisle family for the colored glyphs (glyph color on a light pastille); grey when unknown. */
const AISLE_TONES: ReadonlyArray<[prefix: string, fg: string, bg: string]> = [
  ["fruits", "#E0701F", "#FDEBDD"],
  ["legumes", "#3E8E41", "#E4F3E3"],
  ["viande", "#C0392B", "#FBE3E0"],
  ["poisson", "#2D7FB8", "#E1EFF9"],
  ["surgele", "#3A9AD9", "#E3F2FC"],
  ["pain", "#B7791F", "#FBF0DC"],
  ["snack", "#D69E2E", "#FDF4DC"],
  ["boisson", "#8E44AD", "#F2E6F7"],
  ["lait", "#4A6FA5", "#E6EDF7"],
  ["produits-laitiers", "#4A6FA5", "#E6EDF7"],
  ["epices", "#D2441F", "#FCE6DF"],
  ["assaisonnement", "#9C6B30", "#F6ECDF"],
  ["feculent", "#A0662C", "#F7EADB"],
  ["epicerie-fine", "#6B5B95", "#ECE8F4"],
  ["bien-etre", "#2F9E8F", "#DFF3F0"],
  ["beaute", "#C2477E", "#F9E3ED"],
  ["traiteur", "#B5651D", "#F8E9DA"],
];

export function aisleIconTone(slug: string): { fg: string; bg: string } {
  const match = AISLE_TONES.find(([prefix]) => slug.startsWith(prefix));
  return match ? { fg: match[1], bg: match[2] } : { fg: "#6B5A55", bg: "#F1ECE9" };
}

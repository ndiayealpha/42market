import type { HomePromoDesign } from "@42markets/contracts";

/**
 * The 22 Figma "Bannières" models (Parcours utilisateur 16.12.2026, node
 * 59:5549), colors read from the Figma export. Text stays the admin's: a
 * model only fixes colors, patterns and, for `forme-*`, the shape.
 */
export type PromoShapeKind = "star" | "stamp" | "seal" | "stack" | "coupon" | "arch" | "bag" | "card" | "pennant" | "bubble" | "tilted";

export interface PromoDesignSpec {
  label: string;
  /** CSS background (flat color or stripes). */
  background: string;
  /** 1px frame of the tile. */
  border: string;
  badgeBg: string;
  badgeFg: string;
  eyebrow: string;
  title: string;
  text: string;
  /** Chip behind the inline highlight ("-50%"); image models only. */
  highlightBg: string;
  highlightFg: string;
  ctaBg: string;
  ctaFg: string;
  /** Figma shows "Catalogue →" with an arrow, "En profiter" without. */
  ctaArrow: boolean;
  /** Transparent: the tag is plain bold text next to the button. */
  tagBg: string;
  tagFg: string;
  shape?: PromoShapeKind;
  /** Example lines of the shape, prefilled when the model is picked. */
  shapeExample?: { top: string; value: string; bottom: string };
}

const stripes = (base: string, stripe: string) => `repeating-linear-gradient(135deg, ${base} 0 14px, ${stripe} 14px 28px)`;

const BROWN = "#210D0B";
const WHITE = "#FFFFFF";
const CREAM = "#FFF7D6";

const image = (spec: Partial<PromoDesignSpec> & Pick<PromoDesignSpec, "label" | "background">): PromoDesignSpec => ({
  border: spec.background,
  badgeBg: WHITE,
  badgeFg: BROWN,
  eyebrow: BROWN,
  title: BROWN,
  text: "rgba(33,13,11,.8)",
  highlightBg: "#FDE047",
  highlightFg: BROWN,
  ctaBg: BROWN,
  ctaFg: WHITE,
  ctaArrow: true,
  tagBg: WHITE,
  tagFg: BROWN,
  ...spec,
});

const shape = (spec: Partial<PromoDesignSpec> & Pick<PromoDesignSpec, "label" | "background" | "shape" | "shapeExample">): PromoDesignSpec => ({
  border: "transparent",
  badgeBg: WHITE,
  badgeFg: BROWN,
  eyebrow: CREAM,
  title: CREAM,
  text: "rgba(255,247,214,.85)",
  highlightBg: "transparent",
  highlightFg: "inherit",
  ctaBg: CREAM,
  ctaFg: BROWN,
  ctaArrow: true,
  tagBg: "transparent",
  tagFg: CREAM,
  ...spec,
});

const CITRON = image({ label: "Citron vert", background: "#A3E635", eyebrow: "#064E3B", text: "rgba(26,46,5,.85)", tagFg: "#064E3B" });

export const PROMO_DESIGNS: Record<HomePromoDesign, PromoDesignSpec> = {
  "image-ciel": image({ label: "Ciel", background: "#7DD3FC", eyebrow: "#0C4A6E" }),
  "image-sable": image({ label: "Sable", background: "#E7E5E4", eyebrow: "#B91C1C", text: "#57534E", highlightBg: "#FEE2E2", highlightFg: "#B91C1C", tagBg: "#FEE2E2", tagFg: "#B91C1C" }),
  "image-mangue": image({ label: "Mangue", background: "#FBBF24", badgeFg: "#B91C1C", eyebrow: "#451A03", text: "#78350F", highlightBg: "#DC2626", highlightFg: WHITE, ctaArrow: false }),
  "image-citron": CITRON,
  "image-menthe": image({ label: "Menthe", background: "#D1FAE5", badgeFg: "#022C22", eyebrow: "#065F46", title: "#022C22", text: "#065F46", ctaBg: "#064E3B", ctaArrow: false, tagFg: "#022C22" }),
  "image-lagon": image({ label: "Lagon", background: "#22D3EE", badgeFg: "#083344", eyebrow: "#083344", title: "#083344", text: "#164E63", ctaBg: "#1D4ED8", ctaArrow: false, tagFg: "#083344" }),
  "image-lavande": image({ label: "Lavande", background: "#E0E7FF", eyebrow: "#3730A3", text: "#44403C", ctaArrow: false }),
  "image-orchidee": image({
    label: "Orchidée",
    background: "#A21CAF",
    badgeFg: "#701A75",
    eyebrow: "#FDE047",
    title: WHITE,
    text: "#F5D0FE",
    ctaBg: WHITE,
    ctaFg: "#701A75",
    ctaArrow: false,
    tagBg: "transparent",
    tagFg: "#FDE047",
  }),
  "image-epice": image({ label: "Épice", background: "#F97316", badgeFg: "#9A3412", eyebrow: "#FED7AA", title: WHITE, text: "#FFEDD5", ctaArrow: false, tagBg: "#FDE047" }),
  "image-tropical": { ...CITRON, label: "Tropical" },
  "image-nuit": image({ label: "Nuit", background: "#000000", border: "#3F3F46", eyebrow: WHITE, title: "#FCD34D", text: "rgba(255,255,255,.85)", ctaBg: "#FCD34D", ctaFg: "#000000" }),

  "forme-flash": shape({ label: "Flash", background: stripes("#BA1A1A", "#BF2C2C"), badgeFg: "#BA1A1A", shape: "star", shapeExample: { top: "FLASH", value: "-50%", bottom: "" } }),
  "forme-fret": shape({
    label: "Arrivage",
    background: CREAM,
    border: "#D6CCA5",
    eyebrow: "#2D4B2A",
    title: BROWN,
    text: "#57534E",
    ctaBg: "#39211F",
    ctaFg: WHITE,
    tagFg: "#2D4B2A",
    shape: "stamp",
    shapeExample: { top: "EN RAYON", value: "14H00", bottom: "Vendredi" },
  }),
  "forme-sceau": shape({ label: "Sceau", background: "#2D4B2A", badgeFg: "#2D4B2A", ctaFg: "#2D4B2A", shape: "seal", shapeExample: { top: "SAUVEZ", value: "-60%", bottom: "Dès 17h30" } }),
  "forme-lot": shape({
    label: "Lot",
    background: "linear-gradient(135deg, #043C76, #0A2A5E)",
    badgeFg: "#043C76",
    eyebrow: WHITE,
    title: WHITE,
    text: "rgba(255,255,255,.85)",
    ctaBg: WHITE,
    tagFg: WHITE,
    shape: "stack",
    shapeExample: { top: "OFFRE LOT", value: "2+1", bottom: "OFFERT" },
  }),
  "forme-coupon": shape({
    label: "Coupon",
    background: "#4A044E",
    badgeFg: "#9E2A2B",
    title: WHITE,
    text: "#FDE047",
    ctaBg: WHITE,
    ctaFg: "#4A044E",
    tagFg: WHITE,
    shape: "coupon",
    shapeExample: { top: "COUPON", value: "BISSAP20", bottom: "7 jours" },
  }),
  "forme-horaires": shape({
    label: "Horaires",
    background: stripes("#9E2A2B", "#A63B3C"),
    badgeFg: "#9E2A2B",
    text: "rgba(255,255,255,.8)",
    ctaBg: WHITE,
    ctaFg: "#9E2A2B",
    tagFg: WHITE,
    shape: "arch",
    shapeExample: { top: "7J / 7", value: "21H", bottom: "Fermeture" },
  }),
  "forme-retrait": shape({
    label: "Retrait",
    background: "#1F2937",
    badgeFg: "#1F2937",
    eyebrow: "#FFFAEF",
    title: WHITE,
    text: "rgba(255,255,255,.85)",
    ctaBg: "#FFFAEF",
    ctaFg: "#1F2937",
    tagFg: "#FFFAEF",
    shape: "bag",
    shapeExample: { top: "FRAIS RETRAIT", value: "0 €", bottom: "Sans min." },
  }),
  "forme-fidelite": shape({
    label: "Fidélité",
    background: "#5A122C",
    badgeFg: "#5A122C",
    text: "rgba(255,255,255,.8)",
    ctaFg: "#5A122C",
    shape: "card",
    shapeExample: { top: "MA CARTE", value: "OFFERT", bottom: "" },
  }),
  "forme-groupe": shape({ label: "Groupe", background: "#39211F", badgeFg: "#39211F", text: "rgba(255,255,255,.8)", ctaFg: "#39211F", shape: "pennant", shapeExample: { top: "REMISE GROUPE", value: "-15%", bottom: "Dès 100 €" } }),
  "forme-evenement": shape({
    label: "Événement",
    background: stripes("#FFDAD6", "#F4D0CC"),
    border: "#E9BDB8",
    badgeFg: "#39211F",
    eyebrow: "#9E2A2B",
    title: "#39211F",
    text: "#57534E",
    ctaBg: "#39211F",
    ctaFg: WHITE,
    tagFg: "#9E2A2B",
    shape: "bubble",
    shapeExample: { top: "SAMEDI", value: "10H–17H", bottom: "GRATUIT" },
  }),
  "forme-frais": shape({
    label: "Frais offerts",
    background: "#E7E0C0",
    border: "#D3CBA4",
    badgeFg: "#39211F",
    eyebrow: "#2D4B2A",
    title: "#39211F",
    text: "rgba(57,33,31,.8)",
    ctaBg: "#39211F",
    ctaFg: WHITE,
    tagFg: "#2D4B2A",
    shape: "tilted",
    shapeExample: { top: "FRAIS", value: "0 €", bottom: "Sans minimum" },
  }),
};

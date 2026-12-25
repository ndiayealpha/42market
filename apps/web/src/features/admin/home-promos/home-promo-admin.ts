import type {
  AdminHomePromo,
  HomePromoCounts,
  HomePromoKind,
  HomePromoProductOption,
  HomePromoPromotion,
  HomePromoScope,
  HomePromoShopOption,
  HomePromoTargeting,
  HomePromoUnavailableReason,
  HomePromoVisibility,
} from "@42markets/contracts";

import type { HomePromoTileSource } from "@/src/domain/home-promos";
import { formatPrice } from "@/src/lib/format";

export const VISIBILITY_LABELS: Record<HomePromoVisibility, { label: string; className: string }> = {
  LIVE: { label: "En ligne", className: "bg-success/15 text-foreground-strong" },
  SCHEDULED: { label: "Programmé", className: "bg-info/15 text-foreground-strong" },
  EXPIRED: { label: "Expiré", className: "bg-catalog-chip text-muted-foreground" },
  DRAFT: { label: "Brouillon", className: "bg-warning/20 text-foreground-strong" },
  INACTIVE: { label: "Désactivé", className: "bg-catalog-chip text-muted-foreground" },
  UNAVAILABLE: { label: "Masqué : destination indisponible", className: "bg-danger/15 text-foreground-strong" },
};

export const KIND_LABELS: Record<HomePromoKind, string> = { SHOP: "Épicerie", PRODUCT: "Produit", LINK: "Campagne (lien)" };
export const SCOPE_LABELS: Record<HomePromoScope, string> = { LOCAL: "Zone de l'épicerie", ZONES: "Zones choisies", NATIONAL: "National" };

/** Why a shop or product block is hidden from customers, as the list and the picker say it. */
export const UNAVAILABLE_REASON_LABELS: Record<HomePromoUnavailableReason, string> = {
  SHOP_NOT_LISTED: "épicerie non listée",
  PRODUCT_INACTIVE: "produit retiré de la vente",
  OUT_OF_STOCK: "rupture",
  PROMO_ENDED: "promo terminée",
  PROMO_NOT_STARTED: "promo pas encore commencée",
  NO_PROMO: "aucune promo en cours",
};

/** The destination and diffusion as the form holds them (flat); `toTargeting` turns it into the API's. */
export interface TargetingDraft {
  kind: HomePromoKind;
  /** The chosen shop — for a product block, the shop its product is picked from (not sent). */
  shopId: string | null;
  productId: string | null;
  scope: HomePromoScope;
  zoneIds: string[];
}

/** What the picker last showed for the chosen shop and product (feeds the summary and the live preview). */
export interface PickedTarget {
  shop: HomePromoShopOption | null;
  product: HomePromoProductOption | null;
}

export function draftFromPromo(promo: AdminHomePromo): TargetingDraft {
  return { kind: promo.kind, shopId: promo.targetInfo?.shop.id ?? null, productId: promo.targetInfo?.product?.id ?? null, scope: promo.scope, zoneIds: promo.zones.map((zone) => zone.id) };
}

export const pickedFromPromo = (promo: AdminHomePromo): PickedTarget => ({ shop: promo.targetInfo?.shop ?? null, product: promo.targetInfo?.product ?? null });

/** What was picked, kept only while it is still the draft's choice (changing the shop drops its product). */
export const pickedFor = (draft: TargetingDraft, picked: PickedTarget): PickedTarget => ({
  shop: picked.shop?.id === draft.shopId ? picked.shop : null,
  product: picked.product?.id === draft.productId ? picked.product : null,
});

/** What is still missing before the block can be saved; null when complete. */
export function targetingProblem(draft: TargetingDraft): string | null {
  if (draft.kind === "SHOP" && !draft.shopId) return "Choisissez une épicerie.";
  if (draft.kind === "PRODUCT" && !draft.shopId) return "Choisissez d'abord l'épicerie, puis l'un de ses produits.";
  if (draft.kind === "PRODUCT" && !draft.productId) return "Choisissez un produit de l'épicerie.";
  if (draft.kind === "LINK" && draft.scope === "LOCAL") return "Une campagne n'a pas d'épicerie : choisissez des zones ou « National ».";
  if (draft.scope === "ZONES" && draft.zoneIds.length === 0) return "Choisissez au moins une zone.";
  return null;
}

/** The API's targeting, or null while the form is incomplete (see `targetingProblem`). */
export function toTargeting(draft: TargetingDraft): HomePromoTargeting | null {
  if (targetingProblem(draft)) return null;
  const target: HomePromoTargeting["target"] =
    draft.kind === "SHOP" ? { kind: "SHOP", shopId: draft.shopId! } : draft.kind === "PRODUCT" ? { kind: "PRODUCT", productId: draft.productId! } : { kind: "LINK" };
  const delivery: HomePromoTargeting["delivery"] = draft.scope === "ZONES" ? { scope: "ZONES", zoneIds: draft.zoneIds } : { scope: draft.scope };
  return { target, delivery };
}

/**
 * Switching the type: a shop or product block follows its shop's zone by
 * default, a campaign is national (it has no shop to follow). Chosen zones are kept.
 */
export function changeKind(draft: TargetingDraft, kind: HomePromoKind): TargetingDraft {
  if (kind === draft.kind) return draft;
  const scope: HomePromoScope = kind === "LINK" ? (draft.scope === "LOCAL" ? "NATIONAL" : draft.scope) : draft.kind === "LINK" && draft.scope === "NATIONAL" ? "LOCAL" : draft.scope;
  // Another type: the old pick doesn't carry over (a product's shop stays, it is the same shop picker).
  return { ...draft, kind, scope, productId: null, shopId: kind === "LINK" || draft.kind === "LINK" ? null : draft.shopId };
}

/** The tile the live preview shows for what is picked so far (a free link until a shop or product is). */
export function tileSourceOf(kind: HomePromoKind, picked: PickedTarget): HomePromoTileSource {
  if (kind === "SHOP" && picked.shop) return { kind: "SHOP", shop: picked.shop };
  if (kind === "PRODUCT" && picked.product) return { kind: "PRODUCT", product: picked.product };
  return { kind: "LINK" };
}

/** "Zone de l'épicerie (Rennes)", "Zones : Paris, Rennes", "National". */
export function diffusionLabel(promo: Pick<AdminHomePromo, "scope" | "zones" | "targetInfo">): string {
  if (promo.scope === "NATIONAL") return SCOPE_LABELS.NATIONAL;
  if (promo.scope === "ZONES") return `Zones : ${promo.zones.map((zone) => (zone.isActive ? zone.name : `${zone.name} (inactive)`)).join(", ")}`;
  const zone = promo.targetInfo?.shop.zone;
  return zone ? `${SCOPE_LABELS.LOCAL} (${zone.name})` : `${SCOPE_LABELS.LOCAL} (épicerie sans zone)`;
}

/** Would a visitor of `zoneId` get this block (diffusion only — the target's availability is flagged apart)? */
export function promoReachesZone(promo: Pick<AdminHomePromo, "scope" | "zones" | "targetInfo">, zoneId: string): boolean {
  if (promo.scope === "NATIONAL") return true;
  if (promo.scope === "ZONES") return promo.zones.some((zone) => zone.id === zoneId && zone.isActive);
  return promo.targetInfo?.shop.zone?.id === zoneId;
}

/** "2,00 € au lieu de 3,00 € · -33 % · du 01/12/2026 au 31/12/2026" — the product's own promotion, as stored. */
export function formatPromotion(promotion: HomePromoPromotion): string {
  const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "short", timeZone: "Europe/Paris" });
  const period =
    promotion.startsAtIso && promotion.endsAtIso
      ? `du ${date(promotion.startsAtIso)} au ${date(promotion.endsAtIso)}`
      : promotion.startsAtIso
        ? `dès le ${date(promotion.startsAtIso)}`
        : promotion.endsAtIso
          ? `jusqu'au ${date(promotion.endsAtIso)}`
          : "sans date de fin";
  return `${formatPrice(promotion.price)} au lieu de ${formatPrice(promotion.compareAtPrice)} · -${promotion.discountPercent}% · ${period}`;
}

/** ISO instant → the value of an `<input type="datetime-local">` (the admin's own time zone). */
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `<input type="datetime-local">` value → ISO instant (null when empty or invalid). */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Moves `id` to sit where `targetId` is (drag-and-drop or up/down buttons). */
export function moveId(ids: string[], id: string, targetId: string): string[] {
  const from = ids.indexOf(id);
  const to = ids.indexOf(targetId);
  if (from === -1 || to === -1 || from === to) return ids;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** Internal pages offered as button destinations (any /path or https:// URL is accepted too). */
export const DESTINATION_SUGGESTIONS = [
  { href: "/main/bons-plans", label: "Bons plans" },
  { href: "/main/bons-plans?remise=20", label: "Bons plans -20 % et plus" },
  { href: "/main/nouveaux-arrivages", label: "Nouveaux arrivages" },
  { href: "/main/epiceries", label: "Toutes les épiceries" },
  { href: "/main/recettes", label: "Recettes" },
  { href: "/main/carnet-du-terroir", label: "Carnet du terroir" },
  { href: "/main/commercants/ouvrir-une-boutique", label: "Ouvrir une boutique" },
];

// --- Impressions and clicks ---

const rateFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const countFormatter = new Intl.NumberFormat("fr-FR");

/** Clicks over impressions, as "6,7 %"; a dash while nothing was shown (no rate to speak of). */
export function formatClickRate({ impressions, clicks }: HomePromoCounts): string {
  return impressions === 0 ? "—" : `${rateFormatter.format((clicks / impressions) * 100)} %`;
}

/** "120 affichages · 8 clics · 6,7 %" — what a block's row says of one period. */
export function formatPromoCounts(counts: HomePromoCounts): string {
  const plural = (count: number, one: string, many: string) => `${countFormatter.format(count)} ${count === 1 ? one : many}`;
  return `${plural(counts.impressions, "affichage", "affichages")} · ${plural(counts.clicks, "clic", "clics")} · ${formatClickRate(counts)}`;
}

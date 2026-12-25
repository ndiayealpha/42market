import type { AdminHomePromo } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import {
  changeKind,
  diffusionLabel,
  formatClickRate,
  formatPromoCounts,
  formatPromotion,
  isoToLocalInput,
  localInputToIso,
  moveId,
  pickedFor,
  promoReachesZone,
  type TargetingDraft,
  targetingProblem,
  tileSourceOf,
  toTargeting,
} from "./home-promo-admin";

describe("home promo admin helpers", () => {
  it("round-trips a date through the datetime-local input", () => {
    const iso = localInputToIso("2026-12-24T09:30");
    expect(iso).not.toBeNull();
    expect(isoToLocalInput(iso)).toBe("2026-12-24T09:30");
    expect(localInputToIso("")).toBeNull();
    expect(localInputToIso("not a date")).toBeNull();
    expect(isoToLocalInput(null)).toBe("");
  });

  it("moves an id to its target's place, both ways", () => {
    expect(moveId(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moveId(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(moveId(["a", "b"], "a", "a")).toEqual(["a", "b"]);
    expect(moveId(["a", "b"], "x", "a")).toEqual(["a", "b"]);
  });
});

const draft = (over: Partial<TargetingDraft> = {}): TargetingDraft => ({ kind: "LINK", shopId: null, productId: null, scope: "NATIONAL", zoneIds: [], ...over });

describe("targeting draft", () => {
  it("is complete only with its shop or product, and with a zone when zones are chosen", () => {
    expect(toTargeting(draft())).toEqual({ target: { kind: "LINK" }, delivery: { scope: "NATIONAL" } });
    expect(toTargeting(draft({ kind: "SHOP" }))).toBeNull();
    expect(targetingProblem(draft({ kind: "SHOP" }))).toMatch(/épicerie/);
    expect(toTargeting(draft({ kind: "SHOP", shopId: "s1", scope: "LOCAL" }))).toEqual({ target: { kind: "SHOP", shopId: "s1" }, delivery: { scope: "LOCAL" } });
    expect(targetingProblem(draft({ kind: "PRODUCT", scope: "LOCAL" }))).toMatch(/d'abord l'épicerie/);
    expect(targetingProblem(draft({ kind: "PRODUCT", shopId: "s1", scope: "LOCAL" }))).toMatch(/produit/);
    // A product is sent alone: its shop is read through it.
    expect(toTargeting(draft({ kind: "PRODUCT", shopId: "s1", productId: "p1", scope: "LOCAL" }))?.target).toEqual({ kind: "PRODUCT", productId: "p1" });
    expect(targetingProblem(draft({ scope: "ZONES" }))).toMatch(/zone/);
    expect(toTargeting(draft({ scope: "ZONES", zoneIds: ["z1", "z2"] }))?.delivery).toEqual({ scope: "ZONES", zoneIds: ["z1", "z2"] });
  });

  it("never offers LOCAL for a campaign", () => {
    expect(targetingProblem(draft({ kind: "LINK", scope: "LOCAL" }))).toMatch(/campagne/i);
    expect(toTargeting(draft({ kind: "LINK", scope: "LOCAL" }))).toBeNull();
  });

  it("switching type picks the default diffusion: the shop's zone for a shop or product, national for a campaign", () => {
    expect(changeKind(draft(), "SHOP")).toMatchObject({ kind: "SHOP", scope: "LOCAL", shopId: null });
    expect(changeKind(draft({ kind: "SHOP", shopId: "s1", scope: "LOCAL" }), "LINK")).toMatchObject({ kind: "LINK", scope: "NATIONAL", shopId: null, productId: null });
    // Chosen zones survive, and a shop stays picked from shop to product.
    expect(changeKind(draft({ scope: "ZONES", zoneIds: ["z1"] }), "PRODUCT")).toMatchObject({ scope: "ZONES", zoneIds: ["z1"] });
    expect(changeKind(draft({ kind: "SHOP", shopId: "s1", scope: "LOCAL" }), "PRODUCT")).toMatchObject({ kind: "PRODUCT", shopId: "s1", productId: null, scope: "LOCAL" });
    const same = draft();
    expect(changeKind(same, "LINK")).toBe(same);
  });
});

const shop = { id: "s1", name: "Chez Dupont", slug: "chez-dupont", imageUrl: null, city: "Rennes", zone: { id: "rennes", name: "Rennes" } };
const product = { id: "p1", shopId: "s1", name: "Mangue", imageUrl: null, price: 2, compareAtPrice: 3, discountPercent: 33, shopName: "Chez Dupont", shopSlug: "chez-dupont", packagingLabel: "la pièce", promotion: null, unavailableReason: null };
const block = (over: Partial<AdminHomePromo>) => ({ scope: "NATIONAL", zones: [], targetInfo: null, ...over }) as Pick<AdminHomePromo, "scope" | "zones" | "targetInfo">;
const info = (zone: typeof shop.zone | null) => ({ shop: { ...shop, zone }, product: null, href: "/x", available: true, unavailableReason: null });

describe("diffusion in the admin list", () => {
  it("says who sees a block", () => {
    expect(diffusionLabel(block({}))).toBe("National");
    expect(diffusionLabel(block({ scope: "LOCAL", targetInfo: info(shop.zone) }))).toBe("Zone de l'épicerie (Rennes)");
    expect(diffusionLabel(block({ scope: "LOCAL", targetInfo: info(null) }))).toBe("Zone de l'épicerie (épicerie sans zone)");
    expect(diffusionLabel(block({ scope: "ZONES", zones: [{ id: "paris", name: "Paris", isActive: true }, { id: "lyon", name: "Lyon", isActive: false }] }))).toBe("Zones : Paris, Lyon (inactive)");
  });

  it("filters by zone: national for every zone, local by the shop's zone, chosen zones by membership (active ones)", () => {
    expect(promoReachesZone(block({}), "paris")).toBe(true);
    expect(promoReachesZone(block({ scope: "LOCAL", targetInfo: info(shop.zone) }), "rennes")).toBe(true);
    expect(promoReachesZone(block({ scope: "LOCAL", targetInfo: info(shop.zone) }), "paris")).toBe(false);
    expect(promoReachesZone(block({ scope: "LOCAL", targetInfo: info(null) }), "rennes")).toBe(false);
    const zoned = block({ scope: "ZONES", zones: [{ id: "paris", name: "Paris", isActive: true }, { id: "lyon", name: "Lyon", isActive: false }] });
    expect(promoReachesZone(zoned, "paris")).toBe(true);
    expect(promoReachesZone(zoned, "lyon")).toBe(false);
    expect(promoReachesZone(zoned, "rennes")).toBe(false);
  });
});

describe("what the picker shows of a product", () => {
  it("formats the stored promotion read-only: price, crossed-out price, percentage, period", () => {
    const base = { price: 2, compareAtPrice: 3, discountPercent: 33 };
    const price = (text: string) => text.replace(/ | /g, " ");
    expect(price(formatPromotion({ ...base, startsAtIso: "2026-12-01T10:00:00.000Z", endsAtIso: "2026-12-31T10:00:00.000Z" }))).toBe("2,00 € au lieu de 3,00 € · -33% · du 01/12/2026 au 31/12/2026");
    expect(formatPromotion({ ...base, startsAtIso: null, endsAtIso: "2026-12-31T10:00:00.000Z" })).toContain("jusqu'au 31/12/2026");
    expect(formatPromotion({ ...base, startsAtIso: "2026-12-01T10:00:00.000Z", endsAtIso: null })).toContain("dès le 01/12/2026");
    expect(formatPromotion({ ...base, startsAtIso: null, endsAtIso: null })).toContain("sans date de fin");
  });

  it("keeps a pick only while it is still the draft's choice", () => {
    expect(pickedFor(draft({ kind: "PRODUCT", shopId: "s1", productId: "p1" }), { shop, product })).toEqual({ shop, product });
    expect(pickedFor(draft({ kind: "PRODUCT", shopId: "s2", productId: null }), { shop, product })).toEqual({ shop: null, product: null });
  });

  it("previews the picked shop or product, and a free link until something is picked", () => {
    expect(tileSourceOf("LINK", { shop, product })).toEqual({ kind: "LINK" });
    expect(tileSourceOf("SHOP", { shop: null, product: null })).toEqual({ kind: "LINK" });
    expect(tileSourceOf("SHOP", { shop, product })).toMatchObject({ kind: "SHOP", shop: { name: "Chez Dupont" } });
    expect(tileSourceOf("PRODUCT", { shop, product })).toMatchObject({ kind: "PRODUCT", product: { name: "Mangue", price: 2 } });
  });
});

describe("impressions and clicks in the admin list", () => {
  it("gives the click rate over impressions, to one decimal, in French", () => {
    expect(formatClickRate({ impressions: 120, clicks: 8 })).toBe("6,7 %");
    expect(formatClickRate({ impressions: 4, clicks: 1 })).toBe("25 %");
    expect(formatClickRate({ impressions: 3, clicks: 0 })).toBe("0 %");
  });

  it("has no rate while nothing was shown", () => {
    expect(formatClickRate({ impressions: 0, clicks: 0 })).toBe("—");
  });

  it("sums a period up in one line, with plurals and thousands separated", () => {
    expect(formatPromoCounts({ impressions: 120, clicks: 8 })).toBe("120 affichages · 8 clics · 6,7 %");
    expect(formatPromoCounts({ impressions: 1, clicks: 1 })).toBe("1 affichage · 1 clic · 100 %");
    expect(formatPromoCounts({ impressions: 0, clicks: 0 })).toBe("0 affichages · 0 clics · —");
    // fr-FR groups thousands with a (narrow) no-break space.
    expect(formatPromoCounts({ impressions: 12500, clicks: 250 }).replace(/[\u00a0\u202f]/g, " ")).toBe("12 500 affichages · 250 clics · 2 %");
  });
});

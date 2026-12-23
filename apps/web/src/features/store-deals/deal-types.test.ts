import { describe, expect, it } from "vitest";

import type { DealProduct, StoreDealsSummary } from "@/src/domain/store-deals";

import { countDealsByType, filterStoresByDealType, formatDealBadge, parseDealType } from "./deal-types";

function product(overrides: Partial<DealProduct> = {}): DealProduct {
  return {
    id: "p1",
    slug: "p1",
    name: "Produit",
    packagingLabel: "1 kg",
    price: 2,
    compareAtPrice: 2.6,
    image: { src: "/x.jpg", alt: "" },
    isOutOfStock: false,
    aisleSlug: "epicerie",
    storeSlug: "s1",
    storeName: "Store",
    badge: { kind: "percent", percent: 23 },
    ...overrides,
  };
}

function store(slug: string, products: DealProduct[]): StoreDealsSummary {
  return { slug, name: slug, address: "", pickupMinutes: 15, tagline: "", promoCount: products.length, maxDiscountPercent: 23, products };
}

const flash = product({ id: "flash", isFlashSale: true });
const gaspi = product({ id: "gaspi", badge: { kind: "label", text: "Anti-gaspi" } });
const plain = product({ id: "plain" });

describe("parseDealType", () => {
  it("accepts the known types and falls back to all", () => {
    expect(parseDealType("flash")).toBe("flash");
    expect(parseDealType("anti-gaspi")).toBe("anti-gaspi");
    expect(parseDealType("lots")).toBe("all");
    expect(parseDealType(null)).toBe("all");
  });
});

describe("filterStoresByDealType", () => {
  const stores = [store("a", [flash, plain]), store("b", [gaspi])];

  it("keeps every store for all", () => {
    expect(filterStoresByDealType(stores, "all")).toBe(stores);
  });

  it("keeps only matching products and drops emptied stores", () => {
    const result = filterStoresByDealType(stores, "flash");
    expect(result.map((s) => s.slug)).toEqual(["a"]);
    expect(result[0].products.map((p) => p.id)).toEqual(["flash"]);
  });
});

describe("countDealsByType", () => {
  it("counts the listed products per type", () => {
    expect(countDealsByType([store("a", [flash, plain]), store("b", [gaspi])])).toEqual({ all: 3, flash: 1, "anti-gaspi": 1 });
  });
});

describe("formatDealBadge", () => {
  it("shows the real discount, flagged Flash when running", () => {
    expect(formatDealBadge(plain)).toBe("-23%");
    expect(formatDealBadge(flash)).toBe("-23% Flash");
  });

  it("adds the computed discount to Anti-gaspi", () => {
    expect(formatDealBadge(gaspi)).toBe("Anti-gaspi -23%");
    expect(formatDealBadge(product({ badge: { kind: "label", text: "Anti-gaspi" }, compareAtPrice: undefined }))).toBe("Anti-gaspi");
  });

  it("falls back to the computed percent without a badge, and to nothing without a discount", () => {
    expect(formatDealBadge(product({ badge: undefined }))).toBe("-23%");
    expect(formatDealBadge(product({ badge: undefined, compareAtPrice: undefined }))).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import {
  applyDiscountPercent,
  buildAntiGaspiDeadlineOptions,
  buildProductShareText,
  buildWhatsAppShareUrl,
  calendarDaysUntil,
  canEditStock,
  countStockItemsByFilter,
  describeExpiry,
  formatAddedSince,
  isStockUrgent,
  parseStockSort,
  posterEyebrow,
  roundPrice,
  stockLevelPercent,
  filterStockItems,
  matchesStockFilter,
  parseStockFilter,
  type MerchantStockItem,
} from "./merchant-stock";

function makeItem(overrides: Partial<MerchantStockItem> = {}): MerchantStockItem {
  return {
    id: "item-1",
    slug: "test-item",
    name: "Test Item",
    image: { alt: "Test Item" },
    category: "Fruits",
    aisleSlug: "fruits",
    createdAtIso: "2026-11-01T09:00:00Z",
    packagingLabel: "/kg",
    price: 1,
    isActive: true,
    stockQuantity: 10,
    stockUnit: "kg",
    status: "active",
    tags: [],
    isPromo: false,
    isShortDated: false,
    isNew: false,
    ...overrides,
  };
}

describe("parseStockFilter", () => {
  it("falls back to 'actifs' for an unknown or missing value", () => {
    expect(parseStockFilter(undefined)).toBe("actifs");
    expect(parseStockFilter("bogus")).toBe("actifs");
  });

  it("accepts every real filter value", () => {
    expect(parseStockFilter("rupture")).toBe("rupture");
    expect(parseStockFilter("date-courte")).toBe("date-courte");
  });
});

describe("matchesStockFilter", () => {
  it("matches 'actifs' only when the item is active", () => {
    expect(matchesStockFilter(makeItem({ isActive: true }), "actifs")).toBe(true);
    expect(matchesStockFilter(makeItem({ isActive: false }), "actifs")).toBe(false);
  });

  it("matches 'stock-bas'/'rupture' by status, not by the active flag", () => {
    expect(matchesStockFilter(makeItem({ status: "low-stock" }), "stock-bas")).toBe(true);
    expect(matchesStockFilter(makeItem({ status: "out-of-stock" }), "rupture")).toBe(true);
    expect(matchesStockFilter(makeItem({ status: "active" }), "stock-bas")).toBe(false);
  });

  it("matches 'promo'/'date-courte'/'nouveautes' by their own boolean flags", () => {
    expect(matchesStockFilter(makeItem({ isPromo: true }), "promo")).toBe(true);
    expect(matchesStockFilter(makeItem({ isShortDated: true }), "date-courte")).toBe(true);
    expect(matchesStockFilter(makeItem({ isNew: true }), "nouveautes")).toBe(true);
  });
});

describe("countStockItemsByFilter", () => {
  it("counts each bucket independently — an item can count in more than one", () => {
    const items = [makeItem({ id: "a", isActive: true, isPromo: true }), makeItem({ id: "b", isActive: false, status: "out-of-stock" })];
    const counts = countStockItemsByFilter(items);
    expect(counts.actifs).toBe(1);
    expect(counts.promo).toBe(1);
    expect(counts.rupture).toBe(1);
    expect(counts["stock-bas"]).toBe(0);
  });
});

describe("filterStockItems", () => {
  it("returns only the items matching the given filter", () => {
    const items = [makeItem({ id: "a", isNew: true }), makeItem({ id: "b", isNew: false })];
    expect(filterStockItems(items, "nouveautes").map((item) => item.id)).toEqual(["a"]);
  });
});

describe("applyDiscountPercent", () => {
  it("rounds to the nearest cent", () => {
    expect(applyDiscountPercent(10, 50)).toBe(5);
    expect(applyDiscountPercent(2.8, 50)).toBe(1.4);
    expect(applyDiscountPercent(1.5, 30)).toBe(1.05);
  });
});

describe("buildAntiGaspiDeadlineOptions", () => {
  it("builds 4 options, today through +3 days, with 'Demain' recommended", () => {
    const now = new Date("2026-11-21T09:00:00Z");
    const options = buildAntiGaspiDeadlineOptions(now);
    expect(options).toHaveLength(4);
    expect(options[0].label).toBe("Aujourd'hui");
    expect(options[1].recommended).toBe(true);
    // The end of the day, three calendar days later.
    const last = new Date(options[3].dateIso);
    expect(calendarDaysUntil(options[3].dateIso, now)).toBe(3);
    expect([last.getHours(), last.getMinutes()]).toEqual([23, 59]);
  });
});

describe("stock level", () => {
  it("is the share of the low-stock threshold left, clamped to 0–100, and urgent at a quarter or less", () => {
    expect(stockLevelPercent({ stockQuantity: 2, lowStockThreshold: 10 })).toBe(20);
    expect(stockLevelPercent({ stockQuantity: 40, lowStockThreshold: 10 })).toBe(100);
    expect(stockLevelPercent({ stockQuantity: 3, lowStockThreshold: 0 })).toBeNull();
    expect(isStockUrgent({ stockQuantity: 2, lowStockThreshold: 10 })).toBe(true);
    expect(isStockUrgent({ stockQuantity: 4, lowStockThreshold: 12 })).toBe(false);
  });
});

describe("describeExpiry", () => {
  const now = new Date(2026, 11, 5, 10, 0);
  it("says tonight, tomorrow, in N days, or past — from the real date", () => {
    expect(describeExpiry(new Date(2026, 11, 5, 20, 0).toISOString(), now)).toEqual({ label: "Ce soir (20h)", tone: "danger", daysLeft: 0 });
    expect(describeExpiry(new Date(2026, 11, 6, 12, 0).toISOString(), now)).toMatchObject({ label: "Demain", tone: "warning" });
    expect(describeExpiry(new Date(2026, 11, 8, 12, 0).toISOString(), now)).toMatchObject({ label: "Dans 3 jours", tone: "neutral" });
    expect(describeExpiry(new Date(2026, 11, 4, 12, 0).toISOString(), now)).toMatchObject({ label: "Dépassée", tone: "danger" });
  });
  it("counts days since a product was added", () => {
    expect(formatAddedSince(new Date(2026, 11, 5, 8).toISOString(), now)).toBe("Ajouté aujourd'hui");
    expect(formatAddedSince(new Date(2026, 11, 4, 22).toISOString(), now)).toBe("Ajouté hier");
    expect(formatAddedSince(new Date(2026, 11, 1, 8).toISOString(), now)).toBe("Ajouté il y a 4 jours");
  });
});

describe("poster & sharing", () => {
  it("only claims a new arrival when the product really is new", () => {
    expect(posterEyebrow({ isNew: true, isPromo: false, isShortDated: false })).toBe("Nouvel arrivage");
    expect(posterEyebrow({ isNew: false, isPromo: true, isShortDated: false })).toBe("Promotion");
    expect(posterEyebrow({ isNew: true, isPromo: true, isShortDated: true })).toBe("Anti-gaspi");
    expect(posterEyebrow({ isNew: false, isPromo: false, isShortDated: false, tag: "arrivage" })).toBe("Arrivage");
    expect(posterEyebrow({ isNew: false, isPromo: false, isShortDated: false })).toBe("En rayon");
  });
  it("prefills a wa.me link with the real price and the public product page", () => {
    const text = buildProductShareText({ name: "Mangue", price: 3.9, compareAtPrice: 4.8, isPromo: true, packagingLabel: "la pièce" }, "Chez Awa", "https://x.test/p");
    expect(text).toContain("3,90");
    expect(text).toContain("au lieu de 4,80");
    expect(text).toContain("https://x.test/p");
    expect(buildWhatsAppShareUrl("a b&c")).toBe("https://wa.me/?text=a%20b%26c");
  });
  it("rounds to 10 cents and parses the sort", () => {
    expect(roundPrice(3.87)).toBe(3.9);
    expect(parseStockSort("urgence")).toBe("urgence");
    expect(parseStockSort("nope")).toBe("rayon");
  });
});

describe("canEditStock", () => {
  it("lets an owner or manager edit, never a member nor a suspended shop", () => {
    expect(canEditStock({ role: "OWNER", status: "ACTIVE" })).toBe(true);
    expect(canEditStock({ role: "MANAGER", status: "PENDING" })).toBe(true);
    expect(canEditStock({ role: "MEMBER", status: "ACTIVE" })).toBe(false);
    expect(canEditStock({ role: "OWNER", status: "SUSPENDED" })).toBe(false);
    expect(canEditStock(null)).toBe(false);
  });
});

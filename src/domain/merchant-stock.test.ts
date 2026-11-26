import { describe, expect, it } from "vitest";

import {
  applyDiscountPercent,
  buildAntiGaspiDeadlineOptions,
  countStockItemsByFilter,
  filterStockItems,
  matchesStockFilter,
  parseStockFilter,
  type MerchantStockItem,
} from "./merchant-stock";

function makeItem(overrides: Partial<MerchantStockItem> = {}): MerchantStockItem {
  return {
    id: "item-1",
    name: "Test Item",
    image: { alt: "Test Item" },
    category: "Fruits",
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
    expect(new Date(options[3].dateIso).getTime() - now.getTime()).toBe(3 * 24 * 60 * 60 * 1000);
  });
});

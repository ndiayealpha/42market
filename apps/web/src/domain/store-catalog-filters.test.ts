import { describe, expect, it } from "vitest";

import {
  countStoreCatalogFilters,
  DEFAULT_STORE_CATALOG_FILTERS,
  getStoreCatalogTitle,
  hasActiveStoreCatalogFilters,
  parseStoreCatalogView,
  toStorePromoKind,
} from "./store-catalog-filters";

describe("parseStoreCatalogView", () => {
  it("keeps the known views and falls back to the whole catalog", () => {
    expect(parseStoreCatalogView("nouveautes")).toBe("nouveautes");
    expect(parseStoreCatalogView("meilleures-ventes")).toBe("meilleures-ventes");
    expect(parseStoreCatalogView("autre")).toBe("tout");
    expect(parseStoreCatalogView(undefined)).toBe("tout");
  });
});

describe("hasActiveStoreCatalogFilters", () => {
  it("is false for the defaults (in stock only), true as soon as anything else is picked", () => {
    expect(hasActiveStoreCatalogFilters(DEFAULT_STORE_CATALOG_FILTERS)).toBe(false);
    expect(hasActiveStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, inStock: false })).toBe(true);
    expect(hasActiveStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, q: " bissap " })).toBe(true);
    expect(hasActiveStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, price: "lt3" })).toBe(true);
    expect(hasActiveStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, origins: ["Sénégal"] })).toBe(true);
    expect(hasActiveStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, promoKind: "flash" })).toBe(true);
    expect(hasActiveStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, q: "   " })).toBe(false);
  });
});

describe("countStoreCatalogFilters", () => {
  it("counts nothing for the defaults (in stock only is the default, not a choice)", () => {
    expect(countStoreCatalogFilters(DEFAULT_STORE_CATALOG_FILTERS)).toBe(0);
  });

  it("counts each change from the defaults, one per origin, and ignores the search box", () => {
    expect(
      countStoreCatalogFilters({ ...DEFAULT_STORE_CATALOG_FILTERS, q: "riz", inStock: false, price: "lt3", origins: ["Ghana", "Sénégal"], promoKind: "flash" })
    ).toBe(5);
  });
});

describe("toStorePromoKind", () => {
  it("keeps the kinds the grid can filter on, and falls back to every promo", () => {
    expect(toStorePromoKind("flash")).toBe("flash");
    expect(toStorePromoKind("anti-gaspi")).toBe("anti-gaspi");
    expect(toStorePromoKind("multibuy")).toBe("all");
    expect(toStorePromoKind(undefined)).toBe("all");
  });
});

describe("getStoreCatalogTitle", () => {
  it("names a rayon page after its aisle, the other views after the store", () => {
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "tout", aisleLabel: "Riz & céréales", isAisle: true })).toBe("Riz & céréales");
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "tout", isAisle: false })).toBe("Les rayons de Épicerie Lys");
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "bons-plans", isAisle: false })).toBe("Bons plans de Épicerie Lys");
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "bons-plans", aisleLabel: "Épices", isAisle: true })).toBe("Bons plans · Épices");
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "nouveautes", isAisle: false })).toBe("Nouveautés de Épicerie Lys");
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "nouveautes", aisleLabel: "Épices", isAisle: true })).toBe("Nouveautés · Épices");
    expect(getStoreCatalogTitle({ storeName: "Épicerie Lys", view: "meilleures-ventes", aisleLabel: "Épices", isAisle: true })).toBe("Meilleures ventes · Épices");
  });
});

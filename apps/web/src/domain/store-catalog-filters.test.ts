import { describe, expect, it } from "vitest";

import {
  DEFAULT_STORE_CATALOG_FILTERS,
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

describe("toStorePromoKind", () => {
  it("keeps the kinds the grid can filter on, and falls back to every promo", () => {
    expect(toStorePromoKind("flash")).toBe("flash");
    expect(toStorePromoKind("anti-gaspi")).toBe("anti-gaspi");
    expect(toStorePromoKind("multibuy")).toBe("all");
    expect(toStorePromoKind(undefined)).toBe("all");
  });
});

import { describe, expect, it } from "vitest";

import { searchBasketShops, type CatalogMatch } from "./article-basket";

function product(id: string, name: string, price: number, storeSlug: string, isOutOfStock = false): CatalogMatch {
  return { id, name, packagingLabel: "pot", price, imageUrl: null, isOutOfStock, storeSlug, storeName: storeSlug };
}

describe("searchBasketShops", () => {
  it("keeps the cheapest in-stock product named after each term, the best-covered shop first", () => {
    const shops = searchBasketShops(
      [
        { term: "penja", products: [product("1", "Poivre de Penja", 5, "far"), product("2", "Sel", 1, "near")] },
        { term: "soumbala", products: [product("3", "Soumbala", 3, "near"), product("4", "Soumbala", 2, "far"), product("5", "Soumbala", 1, "far", true)] },
      ],
      ["near", "far"],
    );

    expect(shops.map((shop) => [shop.slug, shop.lines.map((line) => line.productId)])).toEqual([
      ["far", ["1", "4"]],
      ["near", ["3"]],
    ]);
  });

  it("returns no shop when nothing is named after a term", () => {
    expect(searchBasketShops([{ term: "maniguette", products: [product("1", "Riz", 2, "near")] }], ["near"])).toEqual([]);
  });
});

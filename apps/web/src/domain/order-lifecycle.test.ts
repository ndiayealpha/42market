import { describe, expect, it } from "vitest";

import { repriceLines, type CartLine } from "./cart";
import { closedOrderLabel, computeOrderTotal, type MerchantOrderItem } from "./merchant-orders";
import { chargedLines, describeCancellation } from "./orders";

const line = (productId: string, unitPrice: number, quantity = 1): CartLine => ({
  id: `line-${productId}`,
  productId,
  name: `Produit ${productId}`,
  packagingLabel: "la pièce",
  quantity,
  unitPrice,
  image: { src: "/old.jpg", alt: "x" },
});
const product = (id: string, price: number, imageUrl: string | null = null) => ({ id, name: `Produit ${id}`, packagingLabel: "la pièce", price, imageUrl });

describe("repriceLines", () => {
  it("leaves an up-to-date cart untouched", () => {
    const result = repriceLines([line("a", 2, 3)], [product("a", 2)]);
    expect(result).toMatchObject({ repricedNames: [], removedNames: [] });
    expect(result.lines[0]).toMatchObject({ unitPrice: 2, quantity: 3 });
  });

  it("applies the catalog's current price and keeps the quantity", () => {
    const result = repriceLines([line("a", 2, 3)], [product("a", 2.5)]);
    expect(result.repricedNames).toEqual(["Produit a"]);
    expect(result.lines[0]).toMatchObject({ unitPrice: 2.5, quantity: 3 });
  });

  it("drops products that are no longer sold", () => {
    const result = repriceLines([line("a", 2), line("gone", 1)], [product("a", 2)]);
    expect(result.removedNames).toEqual(["Produit gone"]);
    expect(result.lines.map((l) => l.productId)).toEqual(["a"]);
  });

  it("keeps the old photo when the product has none", () => {
    expect(repriceLines([line("a", 2)], [product("a", 2)]).lines[0].image.src).toBe("/old.jpg");
    expect(repriceLines([line("a", 2)], [product("a", 2, "/new.jpg")]).lines[0].image.src).toBe("/new.jpg");
  });
});

describe("missing items are never charged", () => {
  it("chargedLines skips lines the shop marked unavailable", () => {
    expect(chargedLines([{ isAvailable: true }, { isAvailable: false }, {}])).toHaveLength(2);
  });

  it("the merchant's order total skips them too", () => {
    const item = (unitPrice: number, isAvailable: boolean): MerchantOrderItem => ({ id: "i", name: "x", image: { alt: "x" }, quantity: 2, unitLabel: "u", unitPrice, isAvailable, isPacked: false });
    expect(computeOrderTotal({ items: [item(3, true), item(5, false)] })).toBe(6);
  });
});

describe("cancellation wording", () => {
  it("tells the customer who cancelled and why", () => {
    expect(describeCancellation({ cancelledBy: "CUSTOMER" })).toMatch(/Vous avez annulé/);
    expect(describeCancellation({ cancelledBy: "SYSTEM" })).toMatch(/pas été retirée à temps/);
    expect(describeCancellation({ cancelledBy: "MERCHANT", refusalReason: "RUPTURE_STOCK" })).toMatch(/rupture de stock/);
    // Orders cancelled before `cancelledBy` existed were all shop refusals.
    expect(describeCancellation({})).toMatch(/L'épicerie n'a pas pu/);
  });

  it("the shop's board only says « Refusée » when the shop refused", () => {
    expect(closedOrderLabel({ cancelledBy: "MERCHANT" })).toBe("Refusée");
    expect(closedOrderLabel({})).toBe("Refusée");
    expect(closedOrderLabel({ cancelledBy: "CUSTOMER" })).toBe("Annulée par le client");
    expect(closedOrderLabel({ cancelledBy: "SYSTEM" })).toBe("Expirée (non retirée)");
  });
});

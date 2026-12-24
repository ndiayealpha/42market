import { describe, expect, it } from "vitest";

import { maxLineQuantity, MAX_QUANTITY_PER_LINE, mergeCarts, planCartHydration, repriceLines, type CartLine } from "./cart";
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
const product = (id: string, price: number, imageUrl: string | null = null, stockQuantity = 50) => ({ id, name: `Produit ${id}`, packagingLabel: "la pièce", price, imageUrl, stockQuantity });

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

  it("lowers a line above the shop's stock and keeps that stock on the line", () => {
    const result = repriceLines([line("a", 2, 20)], [product("a", 2, null, 15)]);
    expect(result.cappedLabels).toEqual(["Produit a (il en reste 15)"]);
    expect(result.lines[0]).toMatchObject({ quantity: 15, stockQuantity: 15 });
  });

  it("drops a sold-out line", () => {
    const result = repriceLines([line("a", 2, 2), line("b", 1)], [product("a", 2, null, 0), product("b", 1)]);
    expect(result.soldOutNames).toEqual(["Produit a"]);
    expect(result.lines.map((l) => l.productId)).toEqual(["b"]);
  });

  it("keeps the old photo when the product has none", () => {
    expect(repriceLines([line("a", 2)], [product("a", 2)]).lines[0].image.src).toBe("/old.jpg");
    expect(repriceLines([line("a", 2)], [product("a", 2, "/new.jpg")]).lines[0].image.src).toBe("/new.jpg");
  });
});

describe("maxLineQuantity", () => {
  it("is the known stock, within the per-line cap", () => {
    expect(maxLineQuantity({})).toBe(MAX_QUANTITY_PER_LINE);
    expect(maxLineQuantity({ stockQuantity: 3 })).toBe(3);
    expect(maxLineQuantity({ stockQuantity: 500 })).toBe(MAX_QUANTITY_PER_LINE);
    expect(maxLineQuantity({ stockQuantity: -2 })).toBe(0);
  });
});

describe("mergeCarts (sign-in)", () => {
  const cart = (storeSlug: string | null, lines: CartLine[]) => ({ storeSlug, storeName: storeSlug ? `Shop ${storeSlug}` : null, lines });

  it("keeps the tab's cart when the account has none, takes the account's when the tab is empty", () => {
    expect(mergeCarts(cart("x", [line("a", 1)]), cart(null, []))).toEqual({ kind: "keep-local" });
    expect(mergeCarts(cart(null, []), cart("x", [line("a", 1)]))).toEqual({ kind: "use-server" });
  });

  it("merges two carts of the same shop, summing a product in both (capped)", () => {
    const plan = mergeCarts(cart("x", [line("a", 1, 15), line("b", 1, 1)]), cart("x", [line("a", 1, 10), line("c", 1, 2)]));
    expect(plan.kind).toBe("merged");
    if (plan.kind !== "merged") return;
    expect(plan.cart.lines.map((l) => [l.productId, l.quantity])).toEqual([
      ["a", MAX_QUANTITY_PER_LINE],
      ["c", 2],
      ["b", 1],
    ]);
  });

  it("asks when the two carts come from different shops", () => {
    expect(mergeCarts(cart("x", [line("a", 1)]), cart("y", [line("b", 1)]))).toEqual({ kind: "conflict" });
  });
});

describe("planCartHydration (every signed-in page load)", () => {
  const cart = (storeSlug: string | null, lines: CartLine[]) => ({ storeSlug, storeName: storeSlug ? `Shop ${storeSlug}` : null, lines });
  const synced = { ownerId: "u1", userId: "u1" };

  it("never doubles a tab already synced for this account: identical carts on reload, Stripe return, typed URL", () => {
    const same = cart("x", [line("a", 1, 2)]);
    expect(planCartHydration(same, cart("x", [line("a", 1, 2)]), synced)).toEqual({ kind: "keep-local" });
    // Applying the plan on 3 successive reloads keeps 2.
    let local = same;
    for (let reload = 0; reload < 3; reload += 1) {
      const plan = planCartHydration(local, cart("x", [line("a", 1, 2)]), synced);
      if (plan.kind === "merged") local = plan.cart;
    }
    expect(local.lines[0]?.quantity).toBe(2);
  });

  it("same account with an empty tab (new tab, after an order) takes the saved cart", () => {
    expect(planCartHydration(cart(null, []), cart("x", [line("a", 1, 2)]), synced)).toEqual({ kind: "use-server" });
  });

  it("merges once when the tab's cart was filled while signed out (post-login redirect)", () => {
    const plan = planCartHydration(cart("x", [line("a", 1, 1)]), cart("x", [line("a", 1, 2)]), { ownerId: null, userId: "u1" });
    expect(plan.kind).toBe("merged");
    if (plan.kind === "merged") expect(plan.cart.lines[0]?.quantity).toBe(3);
  });

  it("never hands another account's tab cart to this one", () => {
    expect(planCartHydration(cart("x", [line("a", 1, 5)]), cart("y", [line("b", 1, 1)]), { ownerId: "u2", userId: "u1" })).toEqual({ kind: "use-server" });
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

import { describe, expect, it } from "vitest";

import {
  computeOrderTotal,
  computePackingProgress,
  countOrdersByFilter,
  filterOrders,
  matchesOrderFilter,
  parseOrderFilter,
  type MerchantOrder,
  type MerchantOrderItem,
} from "./merchant-orders";

function makeItem(overrides: Partial<MerchantOrderItem> = {}): MerchantOrderItem {
  return {
    id: "item-1",
    name: "Test Item",
    image: { alt: "Test Item" },
    quantity: 2,
    unitLabel: "pièces",
    unitPrice: 3,
    isAvailable: true,
    isPacked: false,
    ...overrides,
  };
}

function makeOrder(overrides: Partial<MerchantOrder> = {}): MerchantOrder {
  return {
    id: "order-1",
    number: "1000",
    customerName: "Test Client",
    status: "a-preparer",
    isUrgent: false,
    pickupAtIso: "2026-11-21T16:30:00Z",
    receivedAtIso: "2026-11-21T16:00:00Z",
    items: [makeItem()],
    ...overrides,
  };
}

describe("parseOrderFilter", () => {
  it("falls back to 'toutes' for an unknown or missing value", () => {
    expect(parseOrderFilter(undefined)).toBe("toutes");
    expect(parseOrderFilter("bogus")).toBe("toutes");
  });

  it("accepts every real filter value", () => {
    expect(parseOrderFilter("a-preparer")).toBe("a-preparer");
    expect(parseOrderFilter("pret")).toBe("pret");
  });
});

describe("matchesOrderFilter", () => {
  it("'a-preparer' matches both 'a-preparer' and 'en-preparation'", () => {
    expect(matchesOrderFilter(makeOrder({ status: "a-preparer" }), "a-preparer")).toBe(true);
    expect(matchesOrderFilter(makeOrder({ status: "en-preparation" }), "a-preparer")).toBe(true);
    expect(matchesOrderFilter(makeOrder({ status: "pret" }), "a-preparer")).toBe(false);
  });

  it("'termine' matches both 'termine' and 'refuse'", () => {
    expect(matchesOrderFilter(makeOrder({ status: "termine" }), "termine")).toBe(true);
    expect(matchesOrderFilter(makeOrder({ status: "refuse" }), "termine")).toBe(true);
  });

  it("'toutes' always matches", () => {
    expect(matchesOrderFilter(makeOrder({ status: "pret" }), "toutes")).toBe(true);
  });
});

describe("countOrdersByFilter / filterOrders", () => {
  it("counts each bucket from the real list, independently", () => {
    const orders = [makeOrder({ id: "a", status: "a-preparer" }), makeOrder({ id: "b", status: "pret" }), makeOrder({ id: "c", status: "refuse" })];
    const counts = countOrdersByFilter(orders);
    expect(counts.toutes).toBe(3);
    expect(counts["a-preparer"]).toBe(1);
    expect(counts.pret).toBe(1);
    expect(counts.termine).toBe(1);
    expect(filterOrders(orders, "termine").map((order) => order.id)).toEqual(["c"]);
  });
});

describe("computeOrderTotal", () => {
  it("sums quantity * unitPrice across items", () => {
    const order = makeOrder({ items: [makeItem({ quantity: 3, unitPrice: 2.5 }), makeItem({ id: "item-2", quantity: 1, unitPrice: 3.2 })] });
    expect(computeOrderTotal(order)).toBeCloseTo(10.7);
  });
});

describe("computePackingProgress", () => {
  it("computes packed/total/percent from the items themselves", () => {
    const order = makeOrder({
      items: [makeItem({ id: "a", isPacked: true }), makeItem({ id: "b", isPacked: true }), makeItem({ id: "c", isPacked: false }), makeItem({ id: "d", isPacked: false }), makeItem({ id: "e", isPacked: false })],
    });
    expect(computePackingProgress(order)).toEqual({ packed: 2, total: 5, percent: 40 });
  });

  it("returns 0% for an order with no items", () => {
    expect(computePackingProgress({ items: [] })).toEqual({ packed: 0, total: 0, percent: 0 });
  });
});

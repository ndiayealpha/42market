import { describe, expect, it } from "vitest";

import {
  buildOrdersHref,
  computeOrderedTotal,
  computeOrderTotal,
  computePackingProgress,
  countActiveOrderListFilters,
  countOrderUnits,
  countOrdersByFilter,
  filterOrders,
  formatOrderDayTime,
  matchesOrderFilter,
  merchantPaymentLabel,
  paginationRange,
  parseOrderFilter,
  parseOrderListFilters,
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

describe("computePackingProgress with unavailable articles", () => {
  it("only counts the articles to hand over", () => {
    const order = makeOrder({ items: [makeItem({ id: "a", isPacked: true }), makeItem({ id: "b", isAvailable: false }), makeItem({ id: "c" })] });
    expect(computePackingProgress(order)).toEqual({ packed: 1, total: 2, percent: 50 });
  });
});

describe("order totals and units", () => {
  it("charges the available articles but remembers what was ordered", () => {
    const order = makeOrder({ items: [makeItem({ id: "a", quantity: 2, unitPrice: 3 }), makeItem({ id: "b", quantity: 1, unitPrice: 4, isAvailable: false })] });
    expect(computeOrderTotal(order)).toBe(6);
    expect(computeOrderedTotal(order)).toBe(10);
    expect(countOrderUnits(order)).toBe(3);
  });
});

describe("filters panel (URL state)", () => {
  it("parses known values only and builds the URL without defaults", () => {
    const filters = parseOrderListFilters("demain", "incident,nope,a-preparer");
    expect(filters).toEqual({ slot: "demain", states: ["a-preparer", "incident"] });
    expect(countActiveOrderListFilters(filters)).toBe(3);
    expect(parseOrderListFilters("hier", undefined)).toEqual({ slot: "tous", states: [] });
    expect(buildOrdersHref("/commercant/commandes", "pret", filters)).toBe("/commercant/commandes?filtre=pret&creneau=demain&etat=a-preparer%2Cincident");
    expect(buildOrdersHref("/commercant/commandes", "toutes", { slot: "tous", states: [] })).toBe("/commercant/commandes");
  });
});

describe("paginationRange", () => {
  it("lists every page when there are few, otherwise the ends and the neighbours", () => {
    expect(paginationRange(1, 3)).toEqual([1, 2, 3]);
    expect(paginationRange(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(paginationRange(1, 12)).toEqual([1, 2, null, 12]);
  });
});

describe("formatOrderDayTime", () => {
  const now = new Date("2026-12-05T10:00:00Z");
  it("names today, yesterday and tomorrow (Paris days), else a short date", () => {
    expect(formatOrderDayTime("2026-12-05T13:30:00Z", now)).toBe("Aujourd'hui, 14h30");
    expect(formatOrderDayTime("2026-12-04T16:45:00Z", now)).toBe("Hier, 17h45");
    expect(formatOrderDayTime("2026-12-06T08:00:00Z", now)).toBe("Demain, 09h00");
    expect(formatOrderDayTime("2026-10-24T14:45:00Z", now)).toMatch(/^24 oct\.?, 16h45$/);
  });
});

describe("merchantPaymentLabel", () => {
  it("says an on-site order was settled once handed over", () => {
    expect(merchantPaymentLabel({ paymentMethod: "ONSITE", paymentStatus: "NONE" })).toBe("À régler sur place");
    expect(merchantPaymentLabel({ paymentMethod: "ONSITE", paymentStatus: "NONE", status: "termine" })).toBe("Réglé sur place");
    expect(merchantPaymentLabel({ paymentMethod: "ONLINE", paymentStatus: "CAPTURED", status: "termine" })).toBe("Payé par carte");
  });
});

import { describe, expect, it } from "vitest";

import { summarizeOrders, summarizeRevenue } from "./merchant-dashboard";
import type { MerchantOrder, MerchantOrderItem } from "./merchant-orders";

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

describe("summarizeOrders", () => {
  it("derives its counts from the same filter predicates as the Commandes screen", () => {
    const orders = [
      makeOrder({ id: "a", status: "a-preparer" }),
      makeOrder({ id: "b", status: "en-preparation" }),
      makeOrder({ id: "c", status: "pret" }),
      makeOrder({ id: "d", status: "termine" }),
      makeOrder({ id: "e", status: "refuse" }),
    ];
    expect(summarizeOrders(orders)).toEqual({ aPreparer: 2, pret: 1, termine: 2, total: 5 });
  });
});

describe("summarizeRevenue", () => {
  const now = new Date("2026-11-21T16:05:00Z");

  it("sums computeOrderTotal over 'termine' orders received on now's calendar day only", () => {
    const orders = [
      makeOrder({ id: "a", status: "termine", receivedAtIso: "2026-11-21T10:00:00Z", items: [makeItem({ quantity: 2, unitPrice: 5 })] }),
      makeOrder({ id: "b", status: "termine", receivedAtIso: "2026-11-21T11:00:00Z", items: [makeItem({ quantity: 1, unitPrice: 4 })] }),
      makeOrder({ id: "c", status: "a-preparer", receivedAtIso: "2026-11-21T12:00:00Z", items: [makeItem({ quantity: 10, unitPrice: 100 })] }),
    ];
    expect(summarizeRevenue(orders, now)).toEqual({ totalRevenue: 14, completedOrderCount: 2, averageBasket: 7, changePercent: null });
  });

  it("returns a 0 average basket and a null trend when no order is completed yet", () => {
    const orders = [makeOrder({ status: "a-preparer" })];
    expect(summarizeRevenue(orders, now)).toEqual({ totalRevenue: 0, completedOrderCount: 0, averageBasket: 0, changePercent: null });
  });

  it("computes a real day-over-day change from yesterday's completed orders, excluding them from today's total", () => {
    const orders = [
      makeOrder({ id: "today", status: "termine", receivedAtIso: "2026-11-21T10:00:00Z", items: [makeItem({ quantity: 1, unitPrice: 12 })] }),
      makeOrder({ id: "yesterday", status: "termine", receivedAtIso: "2026-11-20T10:00:00Z", items: [makeItem({ quantity: 1, unitPrice: 10 })] }),
    ];
    expect(summarizeRevenue(orders, now)).toEqual({ totalRevenue: 12, completedOrderCount: 1, averageBasket: 12, changePercent: 20 });
  });
});

import { describe, expect, it } from "vitest";

import { describeActivity } from "./merchant-activity";

const EVENT = { id: "e1", type: "NEW_ORDER" as const, orderId: "o1", orderNumber: "CMD-AB12", customerName: "Jane D.", isExpress: false, atIso: "2026-12-04T10:00:00.000Z" };

describe("describeActivity", () => {
  it("alerts once per event", () => {
    expect(describeActivity([EVENT, { ...EVENT, id: "e2", type: "CANCELLED_BY_CUSTOMER", orderNumber: "CMD-CD34" }, { ...EVENT, id: "e3", isExpress: true }])).toEqual([
      "Nouvelle commande CMD-AB12 de Jane D. : à accepter.",
      "Jane D. a annulé la commande CMD-CD34. Le stock a été remis en rayon.",
      "Nouvelle commande CMD-AB12 (express) de Jane D. : à accepter.",
    ]);
  });

  it("says when an order was cancelled because nobody accepted it in time", () => {
    expect(describeActivity([{ ...EVENT, type: "ACCEPTANCE_EXPIRED" }])).toEqual(["La commande CMD-AB12 n'a pas été acceptée à temps : elle est annulée et le client prévenu."]);
  });

  it("sums up a burst", () => {
    const burst = [EVENT, { ...EVENT, id: "e2" }, { ...EVENT, id: "e3" }, { ...EVENT, id: "e4", type: "CANCELLED_BY_CUSTOMER" as const }, { ...EVENT, id: "e5", type: "ACCEPTANCE_EXPIRED" as const }];
    expect(describeActivity(burst)).toEqual(["3 nouvelles commandes à accepter.", "1 commande annulée par le client.", "1 commande annulée faute d'acceptation à temps."]);
  });

  it("says nothing when nothing happened", () => {
    expect(describeActivity([])).toEqual([]);
  });
});

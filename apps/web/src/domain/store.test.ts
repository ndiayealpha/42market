import { describe, expect, it } from "vitest";

import { getStatusLabel, getStatusToneClass, getStorePickupLine, isPlaceholderText } from "./store";

describe("getStatusLabel", () => {
  it("returns \"Ouvert\" when open", () => {
    expect(getStatusLabel({ kind: "open" })).toBe("Ouvert");
  });

  it("returns \"Fermé (Ouvre à {opensAt})\" when closed with an opening time", () => {
    expect(getStatusLabel({ kind: "closed", opensAt: "14h" })).toBe("Fermé (Ouvre à 14h)");
  });
});

describe("isPlaceholderText", () => {
  it("spots filler text whatever its case", () => {
    expect(isPlaceholderText("Lorem ipsum dolor sit amet")).toBe(true);
    expect(isPlaceholderText("Épicerie fine. LOREM  IPSUM.")).toBe(true);
  });

  it("keeps real descriptions", () => {
    expect(isPlaceholderText("Poissons fumés, saka-saka & riz jasmin")).toBe(false);
    expect(isPlaceholderText("")).toBe(false);
  });
});

describe("getStorePickupLine", () => {
  it("promises no pickup delay when the shop can't take an order", () => {
    expect(getStorePickupLine({ status: { kind: "closed", noHours: true }, acceptsOrders: false }, "15–20 min")).toBe("Commande indisponible");
    expect(getStorePickupLine({ status: { kind: "open" }, acceptsOrders: false }, "15–20 min")).toBe("Commandes en pause");
    expect(getStorePickupLine({ status: { kind: "open" } }, "15–20 min")).toBe("Retrait 15–20 min");
  });
});

describe("getStatusToneClass", () => {
  it("keeps a neutral tone for a shop without hours", () => {
    expect(getStatusToneClass({ kind: "open" })).toBe("text-mk-forest");
    expect(getStatusToneClass({ kind: "closed" })).toBe("text-mk-red");
    expect(getStatusToneClass({ kind: "closed", noHours: true })).toBe("text-mk-muted");
  });
});

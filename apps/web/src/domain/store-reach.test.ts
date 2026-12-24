import { describe, expect, it } from "vitest";

import { formatOutOfReach, storeOutOfReach } from "./store-reach";

const RENNES = { label: "Rennes (35000)", city: "Rennes", postalCode: "35000", coordinates: { latitude: 48.1173, longitude: -1.6778 } };
const SAINT_ETIENNE = { latitude: 45.4397, longitude: 4.3872 };

describe("storeOutOfReach", () => {
  it("is null for a shop within the radius", () => {
    expect(storeOutOfReach(RENNES, 20, { latitude: 48.12, longitude: -1.68 })).toBeNull();
  });

  it("gives the distance from the chosen place for a shop beyond it", () => {
    const reach = storeOutOfReach(RENNES, 20, SAINT_ETIENNE);
    expect(reach?.radiusKm).toBe(20);
    expect(reach?.fromLabel).toBe("de Rennes (35000)");
    expect(reach!.distanceKm).toBeGreaterThan(450);
    expect(reach!.distanceKm).toBeLessThan(600);
  });

  it("says \"de vous\" for a position without a town", () => {
    expect(storeOutOfReach({ ...RENNES, city: "", label: "Autour de moi" }, 20, SAINT_ETIENNE)?.fromLabel).toBe("de vous");
  });
});

describe("formatOutOfReach", () => {
  it("rounds far distances and names the shop", () => {
    expect(formatOutOfReach({ distanceKm: 412.4, radiusKm: 20, fromLabel: "de Rennes (35000)" }, "NDIAYE")).toBe(
      "NDIAYE est à 412 km de Rennes (35000), hors de votre rayon de 20 km."
    );
  });

  it("keeps one decimal under 10 km", () => {
    expect(formatOutOfReach({ distanceKm: 6.25, radiusKm: 5, fromLabel: "de vous" })).toBe("Cette épicerie est à 6,3 km de vous, hors de votre rayon de 5 km.");
  });
});

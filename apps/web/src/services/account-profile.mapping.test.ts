import { describe, expect, it } from "vitest";

import { getLoyaltyTier } from "@/src/domain/profile";
import { terroirRegionFromOrigin } from "@/src/domain/terroir";
import { toReferenceStore, toTerroirs } from "./account-profile.mapping";
import { parseUnitBasis } from "./favorites-catalog.repository";

const PROFILE = {
  memberSinceIso: "2026-01-01T00:00:00Z",
  isVerified: true,
  stats: { ordersCount: 2, favoritesCount: 1, loyaltyPoints: 12 },
  orderedOrigins: ["Côte d'Ivoire", "Loire (42)"],
  referenceStore: null,
};

describe("profile mapping", () => {
  it("shows only the terroirs of products the user really ordered", () => {
    expect(toTerroirs(PROFILE).map((terroir) => terroir.country)).toEqual(["Côte d'Ivoire"]);
    expect(toTerroirs({ ...PROFILE, orderedOrigins: [] })).toEqual([]);
  });

  it("has no reference store before a first order, or on a closed day", () => {
    expect(toReferenceStore(PROFILE)).toBeNull();
    expect(toReferenceStore({ ...PROFILE, referenceStore: { slug: "s", name: "S", address: "A", pickupStartIso: null, pickupEndIso: null } })).toBeNull();
  });

  it("derives the loyalty tier from real points", () => {
    expect(getLoyaltyTier(12)).toBe("none");
    expect(getLoyaltyTier(150)).toBe("vip");
  });

  it("maps origins to regions without guessing", () => {
    expect(terroirRegionFromOrigin("Côte d'Ivoire")).toBe("afrique-ouest");
    expect(terroirRegionFromOrigin("Loire (42)")).toBeUndefined();
    expect(terroirRegionFromOrigin(null)).toBeUndefined();
  });

  it("reads a per-weight basis from the packaging label", () => {
    expect(parseUnitBasis("barquette 150g")).toEqual({ quantity: 150, unit: "g" });
    expect(parseUnitBasis("format éco 5 kg")).toEqual({ quantity: 5000, unit: "g" });
    expect(parseUnitBasis("bouteille 1L")).toEqual({ quantity: 1000, unit: "ml" });
    expect(parseUnitBasis("la botte")).toBeUndefined();
  });
});

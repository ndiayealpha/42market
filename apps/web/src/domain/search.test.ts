import { describe, expect, it } from "vitest";

import {
  filterSearchGroups,
  normalizeSearchQuery,
  parseSearchFilters,
  resolveStoreResultsLink,
  type SearchStoreGroup,
  sortSearchGroups,
} from "@/src/domain/search";

describe("normalizeSearchQuery", () => {
  it("trims, compacts internal whitespace and caps length", () => {
    expect(normalizeSearchQuery("  Bananes    Plantains  ")).toBe("Bananes Plantains");
    expect(normalizeSearchQuery("a".repeat(100))).toHaveLength(80);
  });
});

describe("parseSearchFilters", () => {
  it("falls back to defaults for unknown or missing params, never crashing", () => {
    expect(parseSearchFilters({})).toEqual({ promoOnly: false, storeSlug: "all", sort: "distance" });
  });

  it("reads every known param from the URL", () => {
    expect(parseSearchFilters({ promo: "1", epicerie: "loirivoire", tri: "price-asc" })).toEqual({
      promoOnly: true,
      storeSlug: "loirivoire",
      sort: "price-asc",
    });
  });

  it("falls back to distance for sorts the data can't back (old URLs)", () => {
    expect(parseSearchFilters({ tri: "rating" }).sort).toBe("distance");
    expect(parseSearchFilters({ tri: "pickup" }).sort).toBe("distance");
  });
});

describe("resolveStoreResultsLink", () => {
  it("falls back to search when there are more matches than shown, catalog otherwise", () => {
    expect(resolveStoreResultsLink(6, 8, "/catalog", "/search")).toEqual({ kind: "search", foundCount: 8, href: "/search" });
    expect(resolveStoreResultsLink(4, 4, "/catalog", "/search")).toEqual({ kind: "catalog", totalCount: 4, href: "/catalog" });
  });
});

describe("filterSearchGroups", () => {
  const GROUPS: SearchStoreGroup[] = [
    {
      slug: "loirivoire",
      name: "LoirIvoire",
      pickupLabel: "15 min",
      distanceLabel: "0,6 km",
      highlight: { kind: "tagline", text: "" },
      resultsLink: { kind: "catalog", totalCount: 1, href: "" },
      products: [{ id: "p1", slug: "p1", name: "A", packagingLabel: "", price: 1, image: { alt: "" }, storeSlug: "loirivoire", storeName: "LoirIvoire", isOutOfStock: false, badge: { kind: "discount", percent: 10 } }],
    },
    {
      slug: "nimba-market",
      name: "Nimba",
      pickupLabel: "30 min",
      distanceLabel: "0,45 km",
      highlight: { kind: "tagline", text: "" },
      resultsLink: { kind: "catalog", totalCount: 1, href: "" },
      products: [{ id: "p2", slug: "p2", name: "B", packagingLabel: "", price: 1, image: { alt: "" }, storeSlug: "nimba-market", storeName: "Nimba", isOutOfStock: false }],
    },
  ];

  it("keeps only the matching store when filtered by storeSlug", () => {
    expect(filterSearchGroups(GROUPS, { promoOnly: false, storeSlug: "nimba-market", sort: "distance" }).map((g) => g.slug)).toEqual(["nimba-market"]);
  });

  it("drops a group with no promo product left when promoOnly is on", () => {
    expect(filterSearchGroups(GROUPS, { promoOnly: true, storeSlug: "all", sort: "distance" }).map((g) => g.slug)).toEqual(["loirivoire"]);
  });
});

describe("sortSearchGroups — distance", () => {
  it("puts the nearest épicerie first and unknown distances last", () => {
    const group = (slug: string, distanceMeters?: number) => ({ slug, distanceMeters }) as SearchStoreGroup;
    const sorted = sortSearchGroups([group("far", 550_500), group("unknown"), group("near", 1_800)], "distance");
    expect(sorted.map((g) => g.slug)).toEqual(["near", "far", "unknown"]);
  });
});

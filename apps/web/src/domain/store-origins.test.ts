import { describe, expect, it } from "vitest";

import { continentOfOrigin, countStoreOrigins, filterStoresByOrigins, groupStoreOriginsByContinent, limitOriginOptions } from "./store-origins";

const shops = [
  { origins: ["France", "Côte d'Ivoire", "Ghana"] },
  { origins: ["Côte d'Ivoire", "Thaïlande"] },
  { origins: ["Sénégal", "Côte d'Ivoire", "Atlantide"] },
  { origins: undefined },
];

describe("continentOfOrigin", () => {
  it("places a country on its continent, whatever the accents or the case", () => {
    expect(continentOfOrigin("Côte d'Ivoire")).toBe("afrique");
    expect(continentOfOrigin("cote d’ivoire")).toBe("afrique");
    expect(continentOfOrigin("RD Congo")).toBe("afrique");
    expect(continentOfOrigin("Thaïlande")).toBe("asie");
    expect(continentOfOrigin("Guadeloupe")).toBe("amerique");
    expect(continentOfOrigin("Loire (42)")).toBe("europe");
  });

  it("never guesses: an unknown origin is 'autres'", () => {
    expect(continentOfOrigin("Atlantide")).toBe("autres");
  });
});

describe("countStoreOrigins", () => {
  it("counts the shops carrying each origin, most shared first then alphabetically", () => {
    expect(countStoreOrigins(shops)).toEqual([
      { origin: "Côte d'Ivoire", count: 3 },
      { origin: "Atlantide", count: 1 },
      { origin: "France", count: 1 },
      { origin: "Ghana", count: 1 },
      { origin: "Sénégal", count: 1 },
      { origin: "Thaïlande", count: 1 },
    ]);
  });
});

describe("limitOriginOptions", () => {
  it("keeps the top ones and the selected ones beyond the limit", () => {
    const options = countStoreOrigins(shops);
    expect(limitOriginOptions(options, 2).map((option) => option.origin)).toEqual(["Côte d'Ivoire", "Atlantide"]);
    expect(limitOriginOptions(options, 2, ["Thaïlande"]).map((option) => option.origin)).toEqual(["Côte d'Ivoire", "Atlantide", "Thaïlande"]);
  });
});

describe("groupStoreOriginsByContinent", () => {
  const groups = groupStoreOriginsByContinent(shops);

  it("lists only the continents the shops really have a product from, most shared first, then in a fixed order", () => {
    expect(groups.map((group) => [group.continent, group.storeCount])).toEqual([
      ["afrique", 3],
      ["asie", 1],
      ["europe", 1],
      ["autres", 1],
    ]);
  });

  it("counts a shop once per continent, however many of its countries are there", () => {
    expect(groups[0]).toEqual({
      continent: "afrique",
      label: "Afrique",
      storeCount: 3,
      origins: [
        { origin: "Côte d'Ivoire", count: 3 },
        { origin: "Ghana", count: 1 },
        { origin: "Sénégal", count: 1 },
      ],
    });
  });

  it("keeps the unknown origins under their own heading", () => {
    expect(groups.find((group) => group.continent === "autres")).toMatchObject({ label: "Autres origines", origins: [{ origin: "Atlantide", count: 1 }] });
  });

  it("is empty when no shop declares an origin", () => {
    expect(groupStoreOriginsByContinent([{ origins: undefined }, { origins: [] }])).toEqual([]);
  });
});

describe("filterStoresByOrigins", () => {
  const listed = [{ slug: "a" }, { slug: "b" }, { slug: "c" }];
  const originsOf = (slug: string) => ({ a: ["Sénégal", "Ghana"], b: ["Ghana"], c: undefined })[slug];

  it("keeps every shop when no origin is checked", () => {
    expect(filterStoresByOrigins(listed, [], originsOf)).toBe(listed);
  });

  it("keeps the shops carrying any checked origin, and drops the ones whose origins are unknown", () => {
    expect(filterStoresByOrigins(listed, ["Sénégal"], originsOf).map((shop) => shop.slug)).toEqual(["a"]);
    expect(filterStoresByOrigins(listed, ["Sénégal", "Ghana"], originsOf).map((shop) => shop.slug)).toEqual(["a", "b"]);
  });
});

import {
  catalogSearchTextOf,
  centsToEuros,
  eurosToCents,
  isValidGtin,
  looksLikeGtin,
  normalizeCatalogSearchText,
  normalizeGtin,
} from "@42markets/contracts";

describe("global catalog rules", () => {
  it("normalizes search text: case, accents, ligatures, spaces", () => {
    expect(normalizeCatalogSearchText("  Riz PARFUMÉ   brisé ")).toBe("riz parfume brise");
    expect(normalizeCatalogSearchText("Œufs & Bœuf — Épices")).toBe("oeufs & boeuf — epices");
    expect(
      catalogSearchTextOf({
        name: "Attiéké",
        brand: null,
        gtin: "3017620422003",
        reference: "42M-ABCD2345",
      })
    ).toBe("attieke 3017620422003 42m-abcd2345");
  });

  it("accepts EAN-8, UPC-A, EAN-13 and GTIN-14 with a correct check digit only", () => {
    expect(isValidGtin("3017620422003")).toBe(true); // EAN-13
    expect(isValidGtin("3017620422004")).toBe(false);
    expect(isValidGtin("96385074")).toBe(true); // EAN-8
    expect(isValidGtin("036000291452")).toBe(true); // UPC-A
    expect(isValidGtin("10012345678902")).toBe(true); // GTIN-14
    expect(isValidGtin("12345")).toBe(false);
    expect(isValidGtin("30176204220a3")).toBe(false);
  });

  it("recognizes a barcode typed with spaces or dashes", () => {
    expect(normalizeGtin("3 017620-422003")).toBe("3017620422003");
    expect(looksLikeGtin("3 017620 422003")).toBe(true);
    expect(looksLikeGtin("riz 25")).toBe(false);
    expect(looksLikeGtin("1234567")).toBe(false);
  });

  it("converts euros and cents without float drift", () => {
    expect(eurosToCents(19.99)).toBe(1999);
    expect(eurosToCents(0.1 + 0.2)).toBe(30);
    expect(centsToEuros(1999)).toBe(19.99);
  });
});

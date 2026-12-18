import { describe, expect, it } from "vitest";

import { formatSearchResultsSummary } from "./search-copy";

describe("formatSearchResultsSummary", () => {
  it("uses the singular for exactly 1 result and 1 store", () => {
    expect(formatSearchResultsSummary(1, 1, "Saint-Étienne")).toBe(
      "1 résultat Click & Collect • 1 épicerie partenaire active à Saint-Étienne"
    );
  });

  it("uses the plural for 0 (fr-FR convention) and for more than 1", () => {
    expect(formatSearchResultsSummary(0, 0, "Saint-Étienne")).toBe(
      "0 résultats Click & Collect • 0 épiceries partenaires actives à Saint-Étienne"
    );
    expect(formatSearchResultsSummary(38, 4, "Saint-Étienne")).toBe(
      "38 résultats Click & Collect • 4 épiceries partenaires actives à Saint-Étienne"
    );
  });
});

describe("formatSearchResultsSummary — several towns", () => {
  it("leaves the town out when the épiceries are in different towns", () => {
    expect(formatSearchResultsSummary(3, 2, "")).toBe("3 résultats Click & Collect • 2 épiceries partenaires actives");
  });
});

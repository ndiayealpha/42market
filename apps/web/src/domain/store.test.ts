import { describe, expect, it } from "vitest";

import { getStatusLabel, isPlaceholderText } from "./store";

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

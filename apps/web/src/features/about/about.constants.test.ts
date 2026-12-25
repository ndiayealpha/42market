import { describe, expect, it } from "vitest";

import { aboutStats, originChips } from "./about.constants";

describe("originChips", () => {
  it("keeps the order of the origins given and only the ones we have a flag for", () => {
    const chips = originChips(["Ghana", "Loire (42)", "Sénégal", "France"]);
    expect(chips.map((chip) => chip.label)).toEqual(["Ghana", "Sénégal"]);
  });

  it("maps a declared origin to its display label and keeps the declared value for the filter", () => {
    expect(originChips(["RD Congo"])).toEqual([{ emoji: "🇨🇩", label: "RDC", origin: "RD Congo" }]);
  });

  it("shows nothing when no shop declares a known origin", () => {
    expect(originChips([])).toEqual([]);
    expect(originChips(["Atlantide"])).toEqual([]);
  });

  it("never repeats an origin", () => {
    expect(originChips(["Mali", "Mali"])).toHaveLength(1);
  });
});

describe("aboutStats", () => {
  const rules = { expressReadyMinutes: 15 };

  it("quotes the platform's express time, not a typed number", () => {
    const express = aboutStats({ expressReadyMinutes: 25 }, null).find((stat) => stat.label === "Retrait express");
    expect(express?.value).toBe("25 min");
    expect(express?.description).toContain("25 minutes");
  });

  it("has no shop-count figure while the count is unknown or zero", () => {
    expect(aboutStats(rules, null)).toHaveLength(3);
    expect(aboutStats(rules, 0)).toHaveLength(3);
  });

  it("leads with the real shop count, pluralised", () => {
    expect(aboutStats(rules, 4)[0]).toMatchObject({ value: "4", label: "Épiceries partenaires" });
    expect(aboutStats(rules, 1)[0]).toMatchObject({ value: "1", label: "Épicerie partenaire" });
  });
});

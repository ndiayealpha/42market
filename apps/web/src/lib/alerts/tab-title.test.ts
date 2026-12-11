import { describe, expect, it } from "vitest";

import { titleWithCount } from "./tab-title";

describe("titleWithCount", () => {
  it("puts the count in front of the title", () => {
    expect(titleWithCount("Commandes | 42 Markets", 2)).toBe("(2) Commandes | 42 Markets");
  });

  it("replaces an earlier count instead of stacking them", () => {
    expect(titleWithCount("(2) Commandes | 42 Markets", 3)).toBe("(3) Commandes | 42 Markets");
    expect(titleWithCount("(99+) Commandes", 120)).toBe("(99+) Commandes");
  });

  it("removes the count once nothing waits", () => {
    expect(titleWithCount("(1) Commandes", 0)).toBe("Commandes");
    expect(titleWithCount("Commandes", 0)).toBe("Commandes");
  });

  it("leaves a title that merely starts with parentheses alone", () => {
    expect(titleWithCount("(Bio) Épicerie", 0)).toBe("(Bio) Épicerie");
  });
});

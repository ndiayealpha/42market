import { describe, expect, it } from "vitest";

import { isoToLocalInput, localInputToIso, moveId } from "./home-promo-admin";

describe("home promo admin helpers", () => {
  it("round-trips a date through the datetime-local input", () => {
    const iso = localInputToIso("2026-12-24T09:30");
    expect(iso).not.toBeNull();
    expect(isoToLocalInput(iso)).toBe("2026-12-24T09:30");
    expect(localInputToIso("")).toBeNull();
    expect(localInputToIso("not a date")).toBeNull();
    expect(isoToLocalInput(null)).toBe("");
  });

  it("moves an id to its target's place, both ways", () => {
    expect(moveId(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moveId(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(moveId(["a", "b"], "a", "a")).toEqual(["a", "b"]);
    expect(moveId(["a", "b"], "x", "a")).toEqual(["a", "b"]);
  });
});

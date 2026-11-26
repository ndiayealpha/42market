import { describe, expect, it } from "vitest";

import { getOpeningStatus } from "./merchant-profile";

describe("getOpeningStatus", () => {
  const hours = { opensAt: "08:00", closesAt: "20:00" };

  it("reports open with the closing time when now falls inside the window", () => {
    const now = new Date("2026-11-21T16:05:00Z");
    expect(getOpeningStatus(hours, now)).toEqual({ isOpen: true, label: "Ouvert jusqu'à 20h" });
  });

  it("reports closed with the opening time when now falls outside the window", () => {
    const now = new Date("2026-11-21T22:30:00Z");
    expect(getOpeningStatus(hours, now)).toEqual({ isOpen: false, label: "Fermé jusqu'à 08h" });
  });

  it("formats non-zero minutes", () => {
    const now = new Date("2026-11-21T07:00:00Z");
    expect(getOpeningStatus({ opensAt: "08:30", closesAt: "19:45" }, now)).toEqual({
      isOpen: false,
      label: "Fermé jusqu'à 08h30",
    });
  });
});

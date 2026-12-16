import { describe, expect, it } from "vitest";

import { buildDirectionsUrl, buildTelUrl, getCompactOpeningLabel, getOpeningStatus, getStoreStatus } from "./store-detail";

const MONDAY_HOURS = { mon: { open: "08:00", close: "19:30" } };

describe("getOpeningStatus", () => {
  it("is open one minute before closing", () => {
    // 2026-08-10 is a Monday.
    const result = getOpeningStatus(MONDAY_HOURS, new Date("2026-08-10T19:29:00+02:00"));
    expect(result).toEqual({ isOpen: true, label: "Ouvert • Ferme à 19h30" });
  });

  it("is closed exactly at closing time", () => {
    const result = getOpeningStatus(MONDAY_HOURS, new Date("2026-08-10T19:30:00+02:00"));
    expect(result).toEqual({ isOpen: false, label: "Fermé • Ouvre à 08h00" });
  });

  it("is closed with no label detail when today has no hours", () => {
    // 2026-08-11 is a Tuesday — no entry in MONDAY_HOURS.
    const result = getOpeningStatus(MONDAY_HOURS, new Date("2026-08-11T12:00:00+02:00"));
    expect(result).toEqual({ isOpen: false, label: "Fermé" });
  });
});

describe("buildDirectionsUrl", () => {
  it("builds a Google Maps directions URL from the address", () => {
    const url = buildDirectionsUrl({ street: "32 rue des docteurs Charcot", city: "Saint-Étienne" });
    expect(url).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=32%20rue%20des%20docteurs%20Charcot%2C%20Saint-%C3%89tienne"
    );
  });
});

describe("buildTelUrl", () => {
  it("strips spaces and dots into a dialable tel: URL", () => {
    expect(buildTelUrl("04 77 00 00 00")).toBe("tel:0477000000");
    expect(buildTelUrl("04.77.00.00.00")).toBe("tel:0477000000");
  });
});

describe("getStoreStatus", () => {
  it("is open within today's hours", () => {
    expect(getStoreStatus(MONDAY_HOURS, new Date("2026-08-10T12:00:00+02:00"))).toEqual({ kind: "open" });
  });

  it("announces today's opening time before the store opens", () => {
    expect(getStoreStatus({ mon: { open: "14:00", close: "19:30" } }, new Date("2026-08-10T09:00:00+02:00"))).toEqual({
      kind: "closed",
      opensAt: "14h",
    });
    expect(getStoreStatus(MONDAY_HOURS, new Date("2026-08-10T07:00:00+02:00"))).toEqual({ kind: "closed", opensAt: "08h" });
  });

  it("is plainly closed after closing time or on a day off", () => {
    expect(getStoreStatus(MONDAY_HOURS, new Date("2026-08-10T20:00:00+02:00"))).toEqual({ kind: "closed" });
    expect(getStoreStatus(MONDAY_HOURS, new Date("2026-08-11T12:00:00+02:00"))).toEqual({ kind: "closed" });
  });
});

describe("getCompactOpeningLabel", () => {
  it("shows the closing time while open", () => {
    expect(getCompactOpeningLabel(MONDAY_HOURS, new Date("2026-08-10T12:00:00+02:00"))).toEqual({ isOpen: true, label: "OUVERT · 19H30" });
  });

  it("shows today's opening time before it, a plain FERMÉ after closing or on a day off", () => {
    expect(getCompactOpeningLabel(MONDAY_HOURS, new Date("2026-08-10T07:00:00+02:00"))).toEqual({ isOpen: false, label: "FERMÉ · OUVRE À 08H00" });
    expect(getCompactOpeningLabel(MONDAY_HOURS, new Date("2026-08-10T20:00:00+02:00"))).toEqual({ isOpen: false, label: "FERMÉ" });
    expect(getCompactOpeningLabel(MONDAY_HOURS, new Date("2026-08-11T12:00:00+02:00"))).toEqual({ isOpen: false, label: "FERMÉ" });
  });
});

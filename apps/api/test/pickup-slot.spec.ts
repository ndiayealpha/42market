import { DEFAULT_PLATFORM_RULES } from "@42markets/contracts";

import type { AppError } from "../src/common/app-error.js";
import { resolvePickupWindow } from "../src/orders/pickup-slot.js";

const RULES = DEFAULT_PLATFORM_RULES;

// Tue–Sat 09:00–19:00, closed Sun/Mon. Dates in December (Paris = UTC+1).
const HOURS = Object.fromEntries(["tue", "wed", "thu", "fri", "sat"].map((day) => [day, { open: "09:00", close: "19:00" }]));
// Wednesday 2026-12-02, 10:00 Paris.
const NOW = new Date("2026-12-02T10:00:00+01:00");

const window = (start: string, end: string) => ({ kind: "window" as const, startIso: new Date(start).toISOString(), endIso: new Date(end).toISOString() });
const code = (fn: () => unknown) => {
  try {
    fn();
    return null;
  } catch (error) {
    return ((error as AppError).getResponse() as { code: string }).code;
  }
};

describe("resolvePickupWindow", () => {
  it("accepts a window inside today's opening hours with enough lead time", () => {
    const slot = window("2026-12-02T14:00:00+01:00", "2026-12-02T15:00:00+01:00");
    expect(resolvePickupWindow(slot, HOURS, NOW, RULES)).toEqual({ start: new Date(slot.startIso), end: new Date(slot.endIso), isExpress: false });
  });

  it("refuses windows too soon, in the past, reversed or too long", () => {
    expect(code(() => resolvePickupWindow(window("2026-12-02T10:05:00+01:00", "2026-12-02T11:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
    expect(code(() => resolvePickupWindow(window("2026-12-01T14:00:00+01:00", "2026-12-01T15:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
    expect(code(() => resolvePickupWindow(window("2026-12-02T15:00:00+01:00", "2026-12-02T14:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
    expect(code(() => resolvePickupWindow(window("2026-12-02T11:00:00+01:00", "2026-12-02T18:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
  });

  it("allows the checkout page a few minutes of slack on the lead time", () => {
    // 20 min lead, 10 min tolerance: a 10:15 start is still fine at 10:00.
    expect(code(() => resolvePickupWindow(window("2026-12-02T10:15:00+01:00", "2026-12-02T11:15:00+01:00"), HOURS, NOW, RULES))).toBeNull();
  });

  it("refuses windows outside opening hours or on a closed day", () => {
    expect(code(() => resolvePickupWindow(window("2026-12-02T18:30:00+01:00", "2026-12-02T19:30:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
    expect(code(() => resolvePickupWindow(window("2026-12-03T08:00:00+01:00", "2026-12-03T09:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
    // Sunday 2026-12-06.
    expect(code(() => resolvePickupWindow(window("2026-12-06T10:00:00+01:00", "2026-12-06T11:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
  });

  it("refuses windows booked more than two weeks ahead", () => {
    expect(code(() => resolvePickupWindow(window("2026-12-30T10:00:00+01:00", "2026-12-30T11:00:00+01:00"), HOURS, NOW, RULES))).toBe("SLOT_UNAVAILABLE");
  });

  it("uses Paris opening hours in summer time too", () => {
    // Wednesday 2026-07-01, 08:00 Paris = 06:00Z; a 09:00–10:00 Paris window opens on time.
    const summerNow = new Date("2026-07-01T08:00:00+02:00");
    expect(code(() => resolvePickupWindow(window("2026-07-01T09:00:00+02:00", "2026-07-01T10:00:00+02:00"), HOURS, summerNow, RULES))).toBeNull();
    expect(code(() => resolvePickupWindow(window("2026-07-01T08:30:00+02:00", "2026-07-01T09:30:00+02:00"), HOURS, summerNow, RULES))).toBe("SLOT_UNAVAILABLE");
  });

  it("only offers express while the shop is open, with time to prepare before closing", () => {
    expect(resolvePickupWindow({ kind: "express" }, HOURS, NOW, RULES)).toMatchObject({ start: NOW, isExpress: true });
    expect(code(() => resolvePickupWindow({ kind: "express" }, HOURS, new Date("2026-12-02T08:30:00+01:00"), RULES))).toBe("SLOT_UNAVAILABLE");
    expect(code(() => resolvePickupWindow({ kind: "express" }, HOURS, new Date("2026-12-02T18:50:00+01:00"), RULES))).toBe("SLOT_UNAVAILABLE");
    // Monday: closed.
    expect(code(() => resolvePickupWindow({ kind: "express" }, HOURS, new Date("2026-12-07T10:00:00+01:00"), RULES))).toBe("SLOT_UNAVAILABLE");
  });

  it("never sets an express window past closing time", () => {
    const late = new Date("2026-12-02T18:40:00+01:00");
    expect(resolvePickupWindow({ kind: "express" }, HOURS, late, RULES).end).toEqual(new Date("2026-12-02T19:00:00+01:00"));
  });
});

describe("resolvePickupWindow with edited rules", () => {
  it("follows a longer lead time", () => {
    const slot = window("2026-12-02T10:40:00+01:00", "2026-12-02T11:40:00+01:00");
    expect(code(() => resolvePickupWindow(slot, HOURS, NOW, RULES))).toBeNull();
    expect(code(() => resolvePickupWindow(slot, HOURS, NOW, { ...RULES, pickupLeadMinutes: 90 }))).toBe("SLOT_UNAVAILABLE");
  });

  it("follows the number of days ahead", () => {
    const slot = window("2026-12-10T14:00:00+01:00", "2026-12-10T15:00:00+01:00");
    expect(code(() => resolvePickupWindow(slot, HOURS, NOW, RULES))).toBeNull();
    expect(code(() => resolvePickupWindow(slot, HOURS, NOW, { ...RULES, maxDaysAhead: 5 }))).toBe("SLOT_UNAVAILABLE");
  });
});

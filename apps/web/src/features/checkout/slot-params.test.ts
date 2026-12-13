import { DEFAULT_PLATFORM_RULES } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { isExpressAvailable } from "./slot-params";

const today = { dateIso: "2026-12-02", label: "Aujourd'hui", isToday: true, isClosed: false };
const window = { openIso: "2026-12-02T09:00:00+01:00", closeIso: "2026-12-02T19:00:00+01:00" };

/** Same rule as apps/api's `resolvePickupWindow` — express offered here is accepted there. */
describe("isExpressAvailable", () => {
  it("is offered while the shop is open with time left to prepare", () => {
    expect(isExpressAvailable(today, window, new Date("2026-12-02T12:00:00+01:00"), DEFAULT_PLATFORM_RULES)).toBe(true);
    expect(isExpressAvailable(today, window, new Date("2026-12-02T18:45:00+01:00"), DEFAULT_PLATFORM_RULES)).toBe(true);
  });

  it("is not offered before opening, too close to closing, or on another day", () => {
    expect(isExpressAvailable(today, window, new Date("2026-12-02T08:30:00+01:00"), DEFAULT_PLATFORM_RULES)).toBe(false);
    expect(isExpressAvailable(today, window, new Date("2026-12-02T18:50:00+01:00"), DEFAULT_PLATFORM_RULES)).toBe(false);
    expect(isExpressAvailable({ ...today, isToday: false }, window, new Date("2026-12-02T12:00:00+01:00"), DEFAULT_PLATFORM_RULES)).toBe(false);
  });

  it("follows the express time the team sets", () => {
    const at = new Date("2026-12-02T18:30:00+01:00");
    expect(isExpressAvailable(today, window, at, DEFAULT_PLATFORM_RULES)).toBe(true);
    expect(isExpressAvailable(today, window, at, { ...DEFAULT_PLATFORM_RULES, expressReadyMinutes: 45 })).toBe(false);
  });
});

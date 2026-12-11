import { todayPickupWindow } from "../src/account/account.service.js";
import { parisDate, parisInstant } from "../src/common/paris-time.js";

describe("Paris time helpers", () => {
  it("reads the Paris calendar day, which starts before UTC midnight", () => {
    // Sunday 23:30 UTC = Monday 00:30 in Paris (winter).
    expect(parisDate(new Date("2026-12-06T23:30:00Z"))).toEqual({ dateIso: "2026-12-07", weekday: "mon" });
  });

  it("builds a Paris wall-clock instant with the right offset (winter and summer)", () => {
    expect(parisInstant("2026-12-03", "08:00").toISOString()).toBe("2026-12-03T07:00:00.000Z");
    expect(parisInstant("2026-08-10", "08:00").toISOString()).toBe("2026-08-10T06:00:00.000Z");
  });

  it("todayPickupWindow returns today's Paris hours as instants", () => {
    const hours = { thu: { open: "08:00", close: "19:30" } };
    expect(todayPickupWindow(hours, new Date("2026-12-03T10:00:00Z"))).toEqual({
      pickupStartIso: "2026-12-03T07:00:00.000Z",
      pickupEndIso: "2026-12-03T18:30:00.000Z",
    });
    expect(todayPickupWindow(hours, new Date("2026-12-04T10:00:00Z"))).toEqual({ pickupStartIso: null, pickupEndIso: null });
  });
});

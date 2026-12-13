import { DEFAULT_PLATFORM_RULES } from "@42markets/contracts";

import { acceptanceDeadline } from "../src/orders/order-acceptance.js";

const MINUTES = DEFAULT_PLATFORM_RULES.acceptanceMinutes;

// Tue–Sat 09:00–19:00, closed Sun/Mon. Dates in December (Paris = UTC+1).
const HOURS = Object.fromEntries(["tue", "wed", "thu", "fri", "sat"].map((day) => [day, { open: "09:00", close: "19:00" }]));
const at = (iso: string) => new Date(iso);
// Far enough not to cap anything.
const LATE_PICKUP_END = at("2026-12-20T19:00:00+01:00");

describe("acceptanceDeadline", () => {
  it("gives the shop 15 minutes when it's open", () => {
    expect(acceptanceDeadline(at("2026-12-02T10:00:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-02T10:15:00+01:00"));
  });

  it("waits for the shop to open when the order comes in at night or on a closed day", () => {
    // Wednesday 22:00 → Thursday 09:15.
    expect(acceptanceDeadline(at("2026-12-02T22:00:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-03T09:15:00+01:00"));
    // Wednesday 07:00 → the same day, 09:15.
    expect(acceptanceDeadline(at("2026-12-02T07:00:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-02T09:15:00+01:00"));
    // Saturday 20:00 → closed Sunday and Monday → Tuesday 09:15.
    expect(acceptanceDeadline(at("2026-12-05T20:00:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-08T09:15:00+01:00"));
  });

  it("doesn't count on the last minutes before closing", () => {
    // Wednesday 18:50: 10 minutes left → Thursday 09:15.
    expect(acceptanceDeadline(at("2026-12-02T18:50:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-03T09:15:00+01:00"));
    // Exactly 15 minutes left: still today.
    expect(acceptanceDeadline(at("2026-12-02T18:45:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-02T19:00:00+01:00"));
  });

  it("never runs past the end of the pickup window, but always leaves 15 minutes", () => {
    const night = at("2026-12-02T22:00:00+01:00");
    expect(acceptanceDeadline(night, HOURS, at("2026-12-03T09:10:00+01:00"), MINUTES)).toEqual(at("2026-12-03T09:10:00+01:00"));
    const now = at("2026-12-02T10:00:00+01:00");
    expect(acceptanceDeadline(now, HOURS, at("2026-12-02T10:05:00+01:00"), MINUTES)).toEqual(at("2026-12-02T10:15:00+01:00"));
  });

  it("counts from the order itself when the shop has no usable hours", () => {
    expect(acceptanceDeadline(at("2026-12-02T22:00:00+01:00"), {}, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-12-02T22:15:00+01:00"));
  });

  it("follows Paris time across the summer time switch", () => {
    // Saturday 2026-03-28 22:00 (UTC+1), closed Sun/Mon → Tuesday 2026-03-31 09:15 (UTC+2).
    expect(acceptanceDeadline(at("2026-03-28T22:00:00+01:00"), HOURS, LATE_PICKUP_END, MINUTES)).toEqual(at("2026-03-31T09:15:00+02:00"));
  });
});

describe("acceptanceDeadline with an edited rule", () => {
  it("uses the acceptance delay it is given", () => {
    expect(acceptanceDeadline(at("2026-12-02T10:00:00+01:00"), HOURS, LATE_PICKUP_END, 30)).toEqual(at("2026-12-02T10:30:00+01:00"));
  });
});

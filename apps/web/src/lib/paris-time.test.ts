import { describe, expect, it } from "vitest";

import { formatParisHour, parisClock, parisDayNumber } from "./paris-time";

describe("parisClock", () => {
  it("reads winter time as UTC+1", () => {
    expect(parisClock(new Date("2026-12-03T07:30:00Z"))).toEqual({ dateIso: "2026-12-03", weekday: "thu", hours: 8, minutes: 30, minutesOfDay: 510 });
  });

  it("reads summer time as UTC+2", () => {
    expect(parisClock(new Date("2026-08-10T06:00:00Z"))).toMatchObject({ dateIso: "2026-08-10", weekday: "mon", hours: 8 });
  });

  it("is already the next Paris day before UTC midnight", () => {
    // 23:30 UTC on Sunday = 00:30 Monday in Paris (winter).
    expect(parisClock(new Date("2026-12-06T23:30:00Z"))).toMatchObject({ dateIso: "2026-12-07", weekday: "mon", hours: 0, minutes: 30 });
  });
});

describe("parisDayNumber", () => {
  it("puts 00:30 Paris on the same day as noon Paris", () => {
    expect(parisDayNumber(new Date("2026-12-06T23:30:00Z"))).toBe(parisDayNumber(new Date("2026-12-07T11:00:00Z")));
  });

  it("counts calendar days across the DST change", () => {
    // 2026-03-29 is the spring-forward Sunday (a 23h day).
    expect(parisDayNumber(new Date("2026-03-30T10:00:00+02:00")) - parisDayNumber(new Date("2026-03-29T00:30:00+01:00"))).toBe(1);
  });
});

describe("formatParisHour", () => {
  it("shows the Paris wall-clock hour", () => {
    expect(formatParisHour(new Date("2026-12-03T07:00:00Z"))).toBe("8h");
    expect(formatParisHour(new Date("2026-12-03T07:00:00Z"), { padZeroMinutes: true })).toBe("8h00");
    expect(formatParisHour(new Date("2026-12-03T07:05:00Z"))).toBe("8h05");
  });
});

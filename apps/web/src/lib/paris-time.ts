/**
 * Every shop is in France: opening hours ("08:00"), pickup slots and "today"
 * are Paris wall-clock values. This is the one place an instant is turned
 * into Paris calendar/clock parts — never `getUTCHours()`/`getUTCDay()`,
 * which are 1h off in winter and 2h off in summer (and the wrong day
 * between midnight and 1–2am).
 */
export const APP_TIME_ZONE = "Europe/Paris";

export type ParisWeekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

export interface ParisClock {
  /** Paris calendar date, "YYYY-MM-DD". */
  dateIso: string;
  weekday: ParisWeekday;
  hours: number;
  minutes: number;
  /** Minutes since Paris midnight — what `openingHours` ("08:00") compare against. */
  minutesOfDay: number;
}

export function parisClock(date: Date): ParisClock {
  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  const hours = Number(parts.hour);
  const minutes = Number(parts.minute);
  return {
    dateIso: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday.slice(0, 3).toLowerCase() as ParisWeekday,
    hours,
    minutes,
    minutesOfDay: hours * 60 + minutes,
  };
}

/** Index of the Paris calendar day (days since 1970-01-01) — subtract two to get "today"/"yesterday"/"tomorrow". */
export function parisDayNumber(date: Date): number {
  return Date.parse(`${parisClock(date).dateIso}T00:00:00Z`) / 86_400_000;
}

/** "8h" / "8h30" in Paris time. */
export function formatParisHour(date: Date, { padZeroMinutes = false } = {}): string {
  const { hours, minutes } = parisClock(date);
  if (minutes === 0) return padZeroMinutes ? `${hours}h00` : `${hours}h`;
  return `${hours}h${String(minutes).padStart(2, "0")}`;
}

/**
 * Shops are in France: opening hours ("08:00") are Paris wall-clock values.
 * Mirrors apps/web's `src/lib/paris-time.ts` — never `getUTCDay()`/`setUTCHours()`.
 */
const TIME_ZONE = "Europe/Paris";

const partsFormatter = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });

export type ParisWeekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

/** Paris calendar date ("YYYY-MM-DD") and weekday of an instant. */
export function parisDate(date: Date): { dateIso: string; weekday: ParisWeekday } {
  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return { dateIso: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday.slice(0, 3).toLowerCase() as ParisWeekday };
}

/** "+01:00" in winter, "+02:00" in summer — read at noon so the DST switch (at 2–3am) never matters. */
function parisOffset(dateIso: string): string {
  const raw = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "shortOffset" })
    .formatToParts(new Date(`${dateIso}T12:00:00Z`))
    .find((part) => part.type === "timeZoneName")?.value;
  const match = /GMT([+-])(\d{1,2})/.exec(raw ?? "");
  return match ? `${match[1]}${match[2].padStart(2, "0")}:00` : "+01:00";
}

/** The instant of a Paris wall-clock time ("08:00") on a Paris calendar date. */
export function parisInstant(dateIso: string, time: string): Date {
  return new Date(`${dateIso}T${time}:00${parisOffset(dateIso)}`);
}

import type { PickupDay } from "@/src/domain/checkout";
import type { StoreDetail, Weekday } from "@/src/domain/store-detail";
import { formatShortDay } from "@/src/lib/format";
import { parisClock } from "@/src/lib/paris-time";

const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** Weekday of a calendar date ("YYYY-MM-DD") — a date has no timezone, so UTC arithmetic on it is exact. */
function weekdayOf(dateIso: string): Weekday {
  return WEEKDAYS[(new Date(`${dateIso}T12:00:00Z`).getUTCDay() + 6) % 7];
}

function addDays(dateIso: string, days: number): string {
  const next = new Date(`${dateIso}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/**
 * Today (Paris calendar day) + the next 2 days the store actually opens.
 * A weekday with no `openingHours` entry (e.g. LoirIvoire's Sunday) is
 * skipped — nothing Sunday-specific is hardcoded here.
 */
export function buildPickupDays(now: Date, openingHours: StoreDetail["openingHours"]): PickupDay[] {
  const days: PickupDay[] = [];
  const todayIso = parisClock(now).dateIso;
  for (let dayOffset = 0; days.length < 3 && dayOffset < 14; dayOffset += 1) {
    const dateIso = addDays(todayIso, dayOffset);
    if (!openingHours[weekdayOf(dateIso)]) continue;
    const isToday = dayOffset === 0;
    days.push({ dateIso, label: isToday ? "Aujourd'hui" : formatShortDay(dateIso), isToday, isClosed: false });
  }
  return days;
}

/** Europe/Paris UTC offset for a given calendar day, DST-aware via `Intl` (no date library needed) — `buildPickupSlots` takes ISO instants with an explicit offset. */
function parisOffsetFor(date: Date): string {
  const noonUtc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12));
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", timeZoneName: "shortOffset" }).formatToParts(noonUtc);
  const raw = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT+1";
  const match = /GMT([+-])(\d+)/.exec(raw);
  const sign = match?.[1] ?? "+";
  const hours = (match?.[2] ?? "1").padStart(2, "0");
  return `${sign}${hours}:00`;
}

function isoAt(dateIso: string, time: string): string {
  return `${dateIso}T${time}:00${parisOffsetFor(new Date(`${dateIso}T12:00:00Z`))}`;
}

export interface DayWindow {
  openIso: string;
  closeIso: string;
}

/** The store's opening window for one `PickupDay`, as ISO instants with their Paris offset — `null` when that weekday has no hours (defensive; `buildPickupDays` never returns a closed day). */
export function buildDayWindow(day: PickupDay, openingHours: StoreDetail["openingHours"]): DayWindow | null {
  const weekday = weekdayOf(day.dateIso);
  const hours = openingHours[weekday];
  if (!hours) return null;
  return { openIso: isoAt(day.dateIso, hours.open), closeIso: isoAt(day.dateIso, hours.close) };
}

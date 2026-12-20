import type { PickupSlot } from "@/src/domain/checkout";
import { parisClock } from "@/src/lib/paris-time";

import { SlotCard } from "./SlotCard";

export interface SlotGridProps {
  slots: PickupSlot[];
  onSelect: (slotId: string) => void;
}

type WindowSlot = Extract<PickupSlot, { kind: "window" }>;

const DAY_PARTS: { id: string; label: string; fromHour: number }[] = [
  { id: "matin", label: "Matin", fromHour: 0 },
  { id: "midi", label: "Midi", fromHour: 12 },
  { id: "apres-midi", label: "Après-midi", fromHour: 14 },
  { id: "soir", label: "Soir", fromHour: 18 },
];

/** Groups window slots by the Paris hour they start at (Matin / Midi / Après-midi / Soir), empty groups dropped. */
function groupByDayPart(slots: WindowSlot[]) {
  return DAY_PARTS.map((part, index) => {
    const toHour = DAY_PARTS[index + 1]?.fromHour ?? 24;
    return {
      ...part,
      slots: slots.filter((slot) => {
        const hour = parisClock(new Date(slot.startIso)).hours;
        return hour >= part.fromHour && hour < toHour;
      }),
    };
  }).filter((part) => part.slots.length > 0);
}

/**
 * One `radiogroup`: the express slot (when offered) as a wide card on top,
 * then the window slots as compact time chips grouped by moment of the day —
 * a full day fits in about one phone screen instead of a long list of cards.
 */
export function SlotGrid({ slots, onSelect }: SlotGridProps) {
  const express = slots.filter((slot) => slot.kind === "express");
  const windows = slots.filter((slot): slot is WindowSlot => slot.kind === "window");
  const parts = groupByDayPart(windows);

  return (
    <div role="radiogroup" aria-label="Créneaux de retrait" className="flex flex-col gap-4">
      {express.map((slot) => (
        <SlotCard key={slot.id} slot={slot} onSelect={onSelect} />
      ))}
      {parts.map((part) => (
        <div key={part.id} role="group" aria-labelledby={`slot-part-${part.id}`} className="flex flex-col gap-2">
          <p id={`slot-part-${part.id}`} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {part.label}
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {part.slots.map((slot) => (
              <SlotCard key={slot.id} slot={slot} onSelect={onSelect} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

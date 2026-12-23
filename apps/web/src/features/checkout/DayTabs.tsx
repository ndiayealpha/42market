"use client";

import { useRef } from "react";
import type { KeyboardEvent } from "react";

import type { PickupDay } from "@/src/domain/checkout";

export interface DayTabsProps {
  days: PickupDay[];
  selectedDateIso: string;
  onChange: (dateIso: string) => void;
}

/**
 * Distinct from `SegmentedControl` (which filters content in place): these
 * tabs switch which day's `SlotGrid` panel is shown below, so the correct
 * ARIA pattern is `tablist`/`tab` with roving tabindex + arrow-key
 * navigation (the WAI-ARIA Tabs pattern), not `radiogroup`. New primitive —
 * nothing in the app already implements keyboard-navigable tabs.
 */
export function DayTabs({ days, selectedDateIso, onChange }: DayTabsProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + delta + days.length) % days.length;
    tabRefs.current[nextIndex]?.focus();
    onChange(days[nextIndex].dateIso);
  }

  return (
    <div role="tablist" aria-label="Jour de retrait" className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]">
      {days.map((day, index) => {
        const isSelected = day.dateIso === selectedDateIso;
        return (
          <button
            key={day.dateIso}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`day-tab-${day.dateIso}`}
            aria-selected={isSelected}
            aria-controls={`day-panel-${day.dateIso}`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(day.dateIso)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`shrink-0 grow border px-4 py-2 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown sm:min-w-[160px] sm:grow-0 ${
              isSelected ? "border-mk-line bg-white font-bold text-mk-brown" : "border-transparent text-mk-muted hover:text-mk-brown"
            }`}
          >
            {day.label}
          </button>
        );
      })}
    </div>
  );
}

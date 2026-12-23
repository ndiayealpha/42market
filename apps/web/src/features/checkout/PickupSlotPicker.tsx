"use client";

import { useEffect, useMemo, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { applySlotSelection, formatPickupSlotLabel, type PickupSlot } from "@/src/domain/checkout";
import type { StoreDetail } from "@/src/domain/store-detail";

import { CheckoutPanel } from "./CheckoutPanel";
import { ConsigneNotice } from "./ConsigneNotice";
import { DayTabs } from "./DayTabs";
import { buildPickupDays } from "./pickup-schedule";
import { SlotGrid } from "./SlotGrid";
import { buildSlotsByDay } from "./slot-params";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface PickupSlotPickerProps {
  now: Date;
  store: StoreDetail;
  selectedSlotId: string | undefined;
  /** `undefined` both clears the selection and covers the "selection just got invalidated" case — see `isSelectionInvalid` below. */
  onSelectSlot: (slotId: string | undefined) => void;
  /** Storybook-only override (e.g. to land on a future day where express is never available) — real usage always starts on today. */
  initialDateIso?: string;
}

/** The next chronologically-available window slot on the same day, at or after `afterStartIso` — express slots aren't ordered against window slots, so they're not a candidate here (M3). */
function findNextAvailableSlotId(daySlots: PickupSlot[], afterStartIso: string | undefined): string | undefined {
  const afterStart = afterStartIso ? new Date(afterStartIso).getTime() : -Infinity;
  const candidates = daySlots
    .filter((slot): slot is Extract<PickupSlot, { kind: "window" }> => slot.kind === "window")
    .filter((slot) => slot.status === "available" && new Date(slot.startIso).getTime() >= afterStart)
    .sort((a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime());
  return candidates[0]?.id;
}

/**
 * K4 (`id="moment-choisi"`, Figma "Choix du créneau de retrait") —
 * `DayTabs` + `SlotGrid` composed together.
 * `now` ticks every minute (M3: "recalcul automatique toutes les
 * minutes") so a slot that quietly expires mid-session (its end passes,
 * or there's no longer enough lead time to prepare it) is re-evaluated
 * without the visitor having to reload or interact.
 */
export function PickupSlotPicker({ now, store, selectedSlotId, onSelectSlot, initialDateIso }: PickupSlotPickerProps) {
  const rules = usePlatformRules();
  const [liveNow, setLiveNow] = useState(now);
  useEffect(() => {
    const id = setInterval(() => setLiveNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const days = useMemo(() => buildPickupDays(liveNow, store.openingHours), [liveNow, store.openingHours]);
  const slotsByDay = useMemo(() => buildSlotsByDay(store, liveNow, rules), [store, liveNow, rules]);
  // Opens on the first day that still has a bookable slot: late in the day, "Aujourd'hui" is all past slots.
  const [selectedDateIso, setSelectedDateIso] = useState(
    () => initialDateIso ?? days.find((day) => slotsByDay.get(day.dateIso)?.some((slot) => slot.status === "available"))?.dateIso ?? days[0]?.dateIso ?? ""
  );
  const allSlots = useMemo(() => Array.from(slotsByDay.values()).flat(), [slotsByDay]);
  const selectedSlot = selectedSlotId ? allSlots.find((slot) => slot.id === selectedSlotId) : undefined;
  const isSelectionInvalid = selectedSlotId !== undefined && selectedSlot?.status !== "available";
  const daySlotsOfSelection = selectedSlotId
    ? (Array.from(slotsByDay.values()).find((daySlots) => daySlots.some((slot) => slot.id === selectedSlotId)) ?? [])
    : [];
  const nextAvailableSlotId = isSelectionInvalid
    ? findNextAvailableSlotId(daySlotsOfSelection, selectedSlot?.kind === "window" ? selectedSlot.startIso : undefined)
    : undefined;

  // Render-time state adjustment on the false→true transition (React's
  // documented pattern — see "You Might Not Need an Effect" — rather than a
  // `useEffect` + `setState`, which the project's lint rules flag as a
  // cascading-render risk). The message is set once when the selection
  // becomes invalid and is otherwise only cleared by the user picking a new
  // slot (`onSelect` below) — it must NOT reset just because the effect
  // below changes `selectedSlotId`, which would also flip
  // `isSelectionInvalid` back to `false` and erase the message before
  // anyone could read it.
  const [wasSelectionInvalid, setWasSelectionInvalid] = useState(false);
  const [invalidationMessage, setInvalidationMessage] = useState<string>();
  if (isSelectionInvalid !== wasSelectionInvalid) {
    setWasSelectionInvalid(isSelectionInvalid);
    if (isSelectionInvalid) {
      setInvalidationMessage(
        nextAvailableSlotId
          ? "Votre créneau n'est plus disponible : nous avons sélectionné le suivant pour vous."
          : "Votre créneau n'est plus disponible, merci d'en choisir un autre."
      );
    }
  }

  // M3: deselect the expired/too-soon slot AND select the next available
  // one on the same day, rather than leaving the visitor with nothing
  // picked.
  useEffect(() => {
    if (isSelectionInvalid) {
      onSelectSlot(nextAvailableSlotId);
    }
  }, [isSelectionInvalid, nextAvailableSlotId, onSelectSlot]);

  // Slots already over can never be picked again: listing them only pushes the bookable ones down the screen.
  const activeSlots = applySlotSelection(slotsByDay.get(selectedDateIso) ?? [], selectedSlotId).filter(
    (slot) => slot.kind !== "window" || new Date(slot.endIso) > liveNow
  );
  const selectedDay = selectedSlot
    ? days.find((day) => slotsByDay.get(day.dateIso)?.some((slot) => slot.id === selectedSlot.id))
    : undefined;
  const selectionSummary =
    selectedSlot && !isSelectionInvalid
      ? `${selectedDay?.label ?? ""} · ${selectedSlot.kind === "window" ? formatPickupSlotLabel(selectedSlot) : `Prêt express (~${selectedSlot.readyInMinutes} min)`}`
      : undefined;

  // Real count for the day tab bar's "N créneaux dispos" (bookable slots only, express included).
  const availableCount = activeSlots.filter((slot) => slot.status !== "unavailable").length;

  return (
    <CheckoutPanel id="moment-choisi" number={2} title="Choix du créneau de retrait">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 border border-mk-line/70 bg-mk-page p-1 sm:flex-row sm:items-center sm:justify-between">
          <DayTabs days={days} selectedDateIso={selectedDateIso} onChange={setSelectedDateIso} />
          <p className="flex items-center gap-1.5 px-3 pb-1 text-xs text-mk-muted sm:pb-0">
            <Icon name="check-circle" size={14} decorative />
            {availableCount === 0 ? "Aucun créneau dispo" : availableCount === 1 ? "1 créneau dispo" : `${availableCount} créneaux dispos`}
          </p>
        </div>

        {invalidationMessage && (
          <p role="alert" aria-live="polite" className="text-sm font-semibold text-mk-red">
            {invalidationMessage}
          </p>
        )}

        <div role="tabpanel" id={`day-panel-${selectedDateIso}`} aria-labelledby={`day-tab-${selectedDateIso}`}>
          {activeSlots.length === 0 ? (
            <p className="text-sm text-mk-muted">Aucun créneau disponible pour ce jour.</p>
          ) : (
            <SlotGrid
              slots={activeSlots}
              onSelect={(slotId) => {
                onSelectSlot(slotId);
                setInvalidationMessage(undefined);
              }}
            />
          )}
        </div>

        <p
          aria-live="polite"
          className={`flex items-center gap-2 px-3 py-2.5 text-sm ${
            selectionSummary ? "bg-mk-butter font-semibold text-mk-brown" : "border border-dashed border-mk-line text-mk-muted"
          }`}
        >
          <Icon name={selectionSummary ? "check-circle" : "clock"} size={16} decorative />
          {selectionSummary ? <span>Retrait : {selectionSummary}</span> : <span>Touchez un horaire pour réserver votre retrait.</span>}
        </p>

        <ConsigneNotice storeName={store.name} />
      </div>
    </CheckoutPanel>
  );
}

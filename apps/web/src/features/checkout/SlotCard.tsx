import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatPickupSlotLabel, type PickupSlot } from "@/src/domain/checkout";
import { formatParisHour } from "@/src/lib/paris-time";

export interface SlotCardProps {
  slot: PickupSlot;
  onSelect: (slotId: string) => void;
}

const BASE = "relative text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

function stateClasses(isUnavailable: boolean, isSelected: boolean): string {
  if (isUnavailable) return "cursor-not-allowed border border-dashed border-mk-line bg-transparent text-mk-muted";
  if (isSelected) return "border border-mk-cocoa bg-mk-cocoa text-white";
  return "border border-mk-line bg-mk-page text-mk-brown hover:border-mk-brown";
}

/** The visible reason stays short on a chip ("Complet" / "Indisponible"); the full domain reason goes to the accessible name. */
function shortReason(reason: string | undefined): string {
  return reason === "Complet" ? "Complet" : "Indisponible";
}

/**
 * One radio inside `SlotGrid`'s `radiogroup`. Availability is never
 * color-only: unavailable slots carry a lock + text, the selected one a
 * check icon, and the accessible name spells out the full state.
 */
export function SlotCard({ slot, onSelect }: SlotCardProps) {
  const isUnavailable = slot.status === "unavailable";
  const isSelected = slot.status === "selected";
  const select = () => !isUnavailable && onSelect(slot.id);

  if (slot.kind === "express") {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={isSelected}
        aria-disabled={isUnavailable || undefined}
        disabled={isUnavailable}
        onClick={select}
        className={`${BASE} flex w-full items-center gap-3 p-3 ${stateClasses(isUnavailable, isSelected)}`}
      >
        <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center ${isSelected ? "bg-white/15" : "border border-mk-line bg-white text-mk-brown"}`}>
          <Icon name={isUnavailable ? "lock" : "clock"} size={18} decorative />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Prêt express · ~{slot.readyInMinutes} min</span>
          <span className="block text-xs opacity-80">
            {isUnavailable ? slot.unavailableReason : `Commande bloquée ${slot.lockedAfterMinutes} min après l'heure`}
          </span>
        </span>
        {isSelected && <Icon name="check-circle" size={18} decorative />}
      </button>
    );
  }

  const label = formatPickupSlotLabel(slot);
  const start = formatParisHour(new Date(slot.startIso), { padZeroMinutes: true });
  const end = formatParisHour(new Date(slot.endIso), { padZeroMinutes: true });
  const isLastSlot = slot.isLastSlot && !isUnavailable;
  const stateText = isUnavailable ? slot.unavailableReason : isSelected ? "sélectionné" : "disponible";
  const extras = [slot.isRecommended && "conseillé", isLastSlot && "dernier créneau"].filter(Boolean).join(", ");

  const statusText = isUnavailable ? shortReason(slot.unavailableReason) : isLastSlot ? "Dernier créneau" : "Disponible";

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      aria-disabled={isUnavailable || undefined}
      aria-label={`${label}, ${stateText}${extras ? `, ${extras}` : ""}`}
      title={isUnavailable ? slot.unavailableReason : undefined}
      disabled={isUnavailable}
      onClick={select}
      className={`${BASE} flex min-h-[64px] flex-col items-start justify-center gap-1 px-3 py-2.5 ${stateClasses(isUnavailable, isSelected)}`}
    >
      {isSelected && (
        <span className="absolute top-2 right-2">
          <Icon name="check-circle" size={14} decorative />
        </span>
      )}
      <span className={`flex items-center gap-1 pr-4 text-[15px] leading-tight font-bold whitespace-nowrap ${isUnavailable ? "line-through decoration-1" : ""}`}>
        {isUnavailable && <Icon name="lock" size={12} decorative />}
        {start} – {end}
      </span>
      {slot.isRecommended && !isUnavailable ? (
        <span className="bg-mk-butter px-1.5 py-px text-[10px] font-bold tracking-wide text-mk-brown uppercase">Conseillé</span>
      ) : (
        <span className={`text-xs leading-tight ${isSelected ? "text-white/80" : isUnavailable || isLastSlot ? "text-mk-muted" : "text-mk-forest"}`}>{statusText}</span>
      )}
    </button>
  );
}

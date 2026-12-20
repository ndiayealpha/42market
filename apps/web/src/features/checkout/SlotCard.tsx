import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatPickupSlotLabel, type PickupSlot } from "@/src/domain/checkout";
import { formatParisHour } from "@/src/lib/paris-time";

export interface SlotCardProps {
  slot: PickupSlot;
  onSelect: (slotId: string) => void;
}

const BASE = "relative rounded-xl text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong";

function stateClasses(isUnavailable: boolean, isSelected: boolean): string {
  if (isUnavailable) return "cursor-not-allowed border border-dashed border-catalog-line bg-transparent text-muted-foreground";
  if (isSelected) return "bg-foreground-strong text-white shadow-card";
  return "border border-catalog-line bg-surface text-foreground-strong hover:border-foreground-strong";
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
        <span
          aria-hidden
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${isSelected ? "bg-white/15" : "bg-catalog-badge-cream text-foreground-strong"}`}
        >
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
      className={`${BASE} flex min-h-14 flex-col items-center justify-center px-1 py-2 text-center ${stateClasses(isUnavailable, isSelected)}`}
    >
      {slot.isRecommended && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-catalog-badge-cream px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-foreground-strong">
          Conseillé
        </span>
      )}
      {isSelected && (
        <span className="absolute top-1 right-1">
          <Icon name="check-circle" size={12} decorative />
        </span>
      )}
      <span className={`flex items-center gap-1 text-[15px] leading-tight font-bold ${isUnavailable ? "line-through decoration-1" : ""}`}>
        {isUnavailable && <Icon name="lock" size={12} decorative />}
        {start}
      </span>
      <span className="text-[11px] leading-tight opacity-75">
        {isUnavailable ? shortReason(slot.unavailableReason) : isLastSlot ? "Dernier créneau" : `jusqu'à ${end}`}
      </span>
    </button>
  );
}

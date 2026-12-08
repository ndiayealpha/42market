"use client";

import { useRef, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useFocusTrap } from "@/src/components/molecules/Dialog/useFocusTrap";
import {
  DEFAULT_ORDER_LIST_FILTERS,
  ORDER_SLOT_LABELS,
  ORDER_STATE_LABELS,
  type OrderListFilters,
  type OrderSlot,
  type OrderSlotCounts,
  type OrderState,
} from "@/src/domain/merchant-orders";

import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { MerchantButton } from "./MerchantOrderUi";

export interface MerchantOrderFiltersDialogProps {
  open: boolean;
  onClose: () => void;
  value: OrderListFilters;
  onApply: (filters: OrderListFilters) => void;
  /** Orders per slot for the current tab and search (null while unknown: no figure shown). */
  slotCounts: OrderSlotCounts | null;
}

const SLOTS = Object.keys(ORDER_SLOT_LABELS) as OrderSlot[];
const STATES = Object.keys(ORDER_STATE_LABELS) as OrderState[];

/** Figma "Overlay Filtres des commandes": pickup slot (one) + preparation state (any), applied together. */
export function MerchantOrderFiltersDialog({ open, onClose, value, onApply, slotCounts }: MerchantOrderFiltersDialogProps) {
  if (!open) return null;
  return <FiltersPanel onClose={onClose} value={value} onApply={onApply} slotCounts={slotCounts} />;
}

function FiltersPanel({ onClose, value, onApply, slotCounts }: Omit<MerchantOrderFiltersDialogProps, "open">) {
  const ref = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<OrderListFilters>(value);
  useFocusTrap(true, onClose, ref);

  function toggleState(state: OrderState) {
    setDraft((current) => ({ ...current, states: current.states.includes(state) ? current.states.filter((entry) => entry !== state) : [...current.states, state] }));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-foreground-strong/50" />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="order-filters-title" className="relative flex max-h-full w-full max-w-[480px] flex-col overflow-y-auto bg-surface shadow-card">
        <div className="flex items-start gap-3 px-8 pb-5 pt-8">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center border border-(--merchant-line) bg-auth-input-tint text-foreground">
            <Icon name="sliders" size={18} decorative />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="order-filters-title" className="font-heading text-2xl font-bold leading-7 text-foreground-strong">
              Filtres des commandes
            </h2>
            <p className="text-xs text-ink-muted">Affiner la file d&apos;attente Click &amp; Collect</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center border border-(--merchant-line) bg-auth-input-tint text-foreground hover:bg-catalog-chip">
            <Icon name="close" size={16} decorative />
          </button>
        </div>

        <div className="flex flex-col gap-4 border-y border-(--merchant-line) bg-(--merchant-canvas) px-6 py-5">
          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-2.5 text-[13px] font-semibold text-foreground-strong">Créneau de retrait</legend>
            <div className="grid grid-cols-2 gap-2">
              {SLOTS.map((slot) => {
                const isActive = draft.slot === slot;
                const count = slot !== "tous" && slotCounts ? ` (${slotCounts[slot]})` : "";
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setDraft((current) => ({ ...current, slot }))}
                    className={`h-[34px] border px-2 text-[13px] ${isActive ? "border-foreground-strong bg-foreground-strong font-semibold text-white" : "border-(--merchant-line) bg-surface text-foreground hover:bg-auth-input-tint"}`}
                  >
                    {ORDER_SLOT_LABELS[slot]}
                    {count}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-semibold text-foreground-strong">Statut de préparation</legend>
            {STATES.map((state) => {
              const isChecked = draft.states.includes(state);
              return (
                <label key={state} className="flex h-11 cursor-pointer items-center justify-between gap-3 bg-surface px-3.5 text-[15px] text-foreground-strong">
                  {ORDER_STATE_LABELS[state]}
                  <input type="checkbox" checked={isChecked} onChange={() => toggleState(state)} className="peer sr-only" />
                  <span
                    aria-hidden
                    className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${isChecked ? "border-foreground-strong bg-foreground-strong text-white" : "border-ink-muted bg-surface"}`}
                  >
                    {isChecked && <MerchantOrderIcon name="check" size={12} />}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </div>

        <div className="flex gap-3 px-6 py-5">
          <MerchantButton tone="soft" size="lg" className="flex-[0_0_auto] px-9" onClick={() => setDraft(DEFAULT_ORDER_LIST_FILTERS)}>
            Réinitialiser
          </MerchantButton>
          <MerchantButton tone="dark" size="lg" className="flex-1" icon={null} onClick={() => onApply(draft)}>
            Appliquer les filtres
            <Icon name="arrow-right" size={16} decorative />
          </MerchantButton>
        </div>
      </div>
    </div>
  );
}

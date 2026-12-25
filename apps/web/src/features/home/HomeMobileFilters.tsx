"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";


import { Icon } from "@/src/components/atoms/Icon/Icon";
import { BottomSheet } from "@/src/components/molecules/BottomSheet/BottomSheet";
import {
  DEFAULT_HOME_STORE_FILTERS,
  type HomeQuickFilter,
  type HomeServiceFilter,
  type HomeStoreFilters,
 
  toggleValue,
} from "@/src/domain/home-store-filters";
import { STORE_SERVICE_FILTER_LABELS, STORE_SERVICE_FILTERS } from "@/src/domain/store";
import type { OriginContinentGroup } from "@/src/domain/store-origins";


export interface HomeMobileFiltersProps {
  filters: HomeStoreFilters;
  onChange: (filters: HomeStoreFilters) => void;
  counts: { all: number; open: number; promos: number };
  /** The real product origins of the shops around, by continent (same tree as the rail). */
  origins: OriginContinentGroup[];
  newArrivalsHref: string;
  /** Shops matching the current filters (the sheet's "Voir N épiceries"). */
  resultCount: number;
}

const CHIP = "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";
const CHIP_OFF = "border-mk-line bg-white text-mk-ink";
const CHIP_ON = "border-mk-brown bg-mk-brown text-white";

function Check({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm ${checked ? "border-mk-brown bg-mk-butter font-semibold text-mk-brown" : "border-mk-line text-mk-ink"}`}>
      <input type="checkbox" checked={checked} onChange={onToggle} className="size-4 shrink-0 accent-[var(--color-mk-brown)]" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/**
 * The desktop filter bar's filters (≥1024px, `HomeStoreFilterBar`), for phones: quick filters
 * as a scrolling row of chips, origins and services in a bottom sheet. Same
 * state and rules as the rail (`home-store-filters`).
 */
export function HomeMobileFilters({ filters, onChange, counts, origins, newArrivalsHref, resultCount }: HomeMobileFiltersProps) {
  const [open, setOpen] = useState(false);

  const activeCount = filters.origins.length + filters.services.length;
  const quickChip = (value: HomeQuickFilter, label: string, count: number) => {
    const on = filters.quick === value;
    // A shortcut to nothing ("Promos 0") only makes the page look empty: shown again once it has results (or while selected).
    if (count === 0 && !on && value !== "all") return null;
    return (
      <button key={value} type="button" aria-pressed={on} onClick={() => onChange({ ...filters, quick: value })} className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}>
        {label}
        <span className={`text-[11px] ${on ? "text-white/80" : "text-mk-muted"}`}>{count}</span>
      </button>
    );
  };
  const toggleService = (service: HomeServiceFilter) => onChange({ ...filters, services: toggleValue(filters.services, service) });

  return (
    <>
      <div role="group" aria-label="Filtrer les épiceries" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`${CHIP} ${activeCount > 0 ? CHIP_ON : CHIP_OFF}`}>
          <Icon name="sliders" size={16} decorative />
          Filtres
          {activeCount > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-white text-[11px] text-mk-brown">{activeCount}</span>}
        </button>
        {quickChip("all", "Toutes", counts.all)}
        {quickChip("open", "Ouvertes maintenant", counts.open)}
        {quickChip("promos", "Promos", counts.promos)}
        <Link href={newArrivalsHref} className={`${CHIP} ${CHIP_OFF}`}>
          Nouveautés
          <Icon name="arrow-right" size={14} decorative />
        </Link>
      </div>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Filtres"
        footer={
          <>
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_HOME_STORE_FILTERS, quick: filters.quick })}
              disabled={activeCount === 0}
              className="h-12 rounded-xl px-4 text-sm font-semibold text-mk-brown underline-offset-2 hover:underline disabled:text-mk-muted disabled:no-underline"
            >
              Réinitialiser
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-12 flex-1 rounded-xl bg-mk-brown text-sm font-semibold text-white">
              {resultCount === 0 ? "Aucune épicerie" : `Voir ${resultCount} épicerie${resultCount > 1 ? "s" : ""}`}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {origins.length > 0 && (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-[11px] font-bold tracking-[0.5px] text-mk-muted uppercase">Explorer par origine</legend>
              {origins.map((group) => (
                <div key={group.continent} role="group" aria-label={group.label} className="flex flex-col gap-2">
                  <p className="flex items-baseline justify-between text-xs font-semibold text-mk-brown">
                    {group.label}
                    <span className="text-[11px] font-normal text-mk-muted">{group.storeCount}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.origins.map(({ origin }) => (
                      <Check key={origin} checked={filters.origins.includes(origin)} onToggle={() => onChange({ ...filters, origins: toggleValue(filters.origins, origin) })}>
                        {origin}
                      </Check>
                    ))}
                  </div>
                </div>
              ))}
            </fieldset>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[11px] font-bold tracking-[0.5px] text-mk-muted uppercase">Services en boutique</legend>
            {STORE_SERVICE_FILTERS.map((service) => (
              <Check key={service} checked={filters.services.includes(service)} onToggle={() => toggleService(service)}>
                {STORE_SERVICE_FILTER_LABELS[service]}
              </Check>
            ))}
          </fieldset>
        </div>
      </BottomSheet>
    </>
  );
}

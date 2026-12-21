"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import type { MerchantServiceDto } from "@42markets/contracts";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import {
  DEFAULT_HOME_STORE_FILTERS,
  type HomeQuickFilter,
  type HomeServiceFilter,
  type HomeStoreFilters,
  homeServiceOptions,
  toggleValue,
} from "@/src/domain/home-store-filters";
import { STORE_SERVICE_SHORT_LABELS } from "@/src/domain/store";


export interface HomeStoreFilterBarProps {
  filters: HomeStoreFilters;
  onChange: (filters: HomeStoreFilters) => void;
  counts: { all: number; open: number; promos: number };
  origins: string[];
  clickCollectLabel: string;
  declaredServices: MerchantServiceDto[];
}

const CHIP =
  "rounded-full flex h-8 shrink-0 items-center gap-1.5 border px-3 text-xs leading-4 font-semibold whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";
const CHIP_OFF = "border-mk-line bg-white text-mk-ink hover:bg-mk-page";
const CHIP_ON = "border-mk-brown bg-mk-brown text-white";

function Check({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs leading-4 hover:bg-mk-page ${checked ? "font-semibold text-mk-brown" : "text-mk-ink"}`}>
      <input type="checkbox" checked={checked} onChange={onToggle} className="size-3.5 shrink-0 accent-[var(--color-mk-brown)]" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/** A chip that opens a small panel of checkboxes; closes on Escape, on a click outside, or when focus leaves it. */
function FilterMenu({ label, activeCount, children }: { label: string; activeCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        // Keyboard: Tab out of the menu closes it. A click on a label blurs to nothing (relatedTarget null): the outside-click listener decides.
        const next = event.relatedTarget as Node | null;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`${CHIP} ${activeCount > 0 ? CHIP_ON : CHIP_OFF}`}
      >
        {label}
        {activeCount > 0 && <span className="flex size-4 items-center justify-center rounded-full bg-white text-[10px] text-mk-brown">{activeCount}</span>}
        <Icon name="chevron-down" size={14} decorative className={`transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={panelId} role="group" aria-label={label} className="absolute top-full left-0 z-30 mt-1 flex w-60 flex-col rounded-xl border border-mk-line bg-white p-1 shadow-[0_8px_24px_rgba(33,13,11,0.12)]">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * The stores grid's filters as one row of chips (replaces the old left rail):
 * quick views with their real counts, then origins and services in menus.
 * A view with no shop ("Promos 0") isn't offered until it has some.
 */
export function HomeStoreFilterBar({ filters, onChange, counts, origins, clickCollectLabel, declaredServices }: HomeStoreFilterBarProps) {
  const toggleService = (service: HomeServiceFilter) => onChange({ ...filters, services: toggleValue(filters.services, service) });
  const hasFilters = filters.quick !== "all" || filters.origins.length > 0 || filters.services.length > 0;

  const quickChip = (value: HomeQuickFilter, label: string, count: number) => {
    const on = filters.quick === value;
    if (count === 0 && !on && value !== "all") return null;
    return (
      <button key={value} type="button" aria-pressed={on} onClick={() => onChange({ ...filters, quick: value })} className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}>
        {label}
        <span className={`text-[11px] font-medium ${on ? "text-white/75" : "text-mk-muted"}`}>{count}</span>
      </button>
    );
  };

  return (
    <div role="group" aria-label="Filtrer les épiceries" className="flex flex-wrap items-center gap-2">
      {quickChip("all", "Toutes", counts.all)}
      {quickChip("open", "Ouvertes maintenant", counts.open)}
      {quickChip("promos", "Promos en cours", counts.promos)}

      <span aria-hidden className="mx-1 h-5 w-px bg-mk-line" />

      {origins.length > 0 && (
        <FilterMenu label="Origine" activeCount={filters.origins.length}>
          {origins.map((origin) => (
            <Check key={origin} checked={filters.origins.includes(origin)} onToggle={() => onChange({ ...filters, origins: toggleValue(filters.origins, origin) })}>
              {origin}
            </Check>
          ))}
        </FilterMenu>
      )}
      <FilterMenu label="Services en boutique" activeCount={filters.services.length}>
        <Check checked={filters.services.includes("click-collect")} onToggle={() => toggleService("click-collect")}>
          {clickCollectLabel}
        </Check>
        {homeServiceOptions(declaredServices).map((service) => (
          <Check key={service} checked={filters.services.includes(service)} onToggle={() => toggleService(service)}>
            {STORE_SERVICE_SHORT_LABELS[service]}
          </Check>
        ))}
      </FilterMenu>

      {hasFilters && (
        <button
          type="button"
          onClick={() => onChange(DEFAULT_HOME_STORE_FILTERS)}
          className="h-8 px-2 text-xs font-semibold text-mk-brown underline underline-offset-2 outline-none hover:text-mk-cocoa focus-visible:outline-2 focus-visible:outline-mk-brown"
        >
          Effacer les filtres
        </button>
      )}
    </div>
  );
}

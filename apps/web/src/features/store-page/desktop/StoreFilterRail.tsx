"use client";

import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { STORE_PRICE_RANGES, STORE_PROMO_KINDS, type StoreCatalogFilters, type StorePriceRange } from "@/src/domain/store-catalog-filters";

export interface StoreFilterRailProps {
  filters: StoreCatalogFilters;
  /** The aisle's distinct origins (the section is left out while none is known). */
  origins: string[];
  /** Bons-plans page: the "Type de promo" group. */
  showPromoKinds?: boolean;
  /** Default true. The "Origine" group moves into the left sidebar on the bons-plans and nouveautés pages (Figma "LEFT PERSISTENT RAIL"). */
  showOrigins?: boolean;
  onChange: (filters: StoreCatalogFilters) => void;
  onReset: () => void;
  /** "sheet": inside the phone bottom sheet, which has its own title and reset button. */
  variant?: "rail" | "sheet";
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5 border-t border-mk-line/50 pt-3">
      <legend className="float-left mb-1 w-full text-xs leading-4 font-semibold text-mk-brown">{title}</legend>
      <div className="clear-both flex flex-col gap-1.5">{children}</div>
    </fieldset>
  );
}

export function Checkbox({ checked, onChange, children, className = "gap-2 text-xs" }: { checked: boolean; onChange: () => void; children: ReactNode; className?: string }) {
  return (
    <label className={`flex cursor-pointer items-center leading-4 text-mk-ink ${className}`}>
      <span className="relative flex size-4 shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          className={`peer size-4 cursor-pointer appearance-none border border-mk-check bg-white checked:border-mk-cocoa checked:bg-mk-cocoa ${FOCUS}`}
        />
        <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute inset-0 hidden size-4 peer-checked:block">
          <path d="M3.5 8.2l3 3L12.5 5" fill="none" stroke="white" strokeWidth="2" />
        </svg>
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </label>
  );
}

function Radio({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs leading-4 text-mk-ink">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className={`size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-mk-check bg-white checked:border-[5px] checked:border-mk-cocoa ${FOCUS}`}
      />
      <span>{children}</span>
    </label>
  );
}

/**
 * Figma "Aside — RIGHT PERSISTENT FILTER RAIL". "Labels & Régimes" (Bio,
 * Halal, Végan, Origine certifiée) is left out: products carry no such
 * label yet, and a filter that can match nothing would only mislead.
 */
export function StoreFilterRail({ filters, origins, showPromoKinds = false, showOrigins = true, onChange, onReset, variant = "rail" }: StoreFilterRailProps) {
  const setPrice = (price: StorePriceRange) => onChange({ ...filters, price });
  const toggleOrigin = (origin: string) =>
    onChange({ ...filters, origins: filters.origins.includes(origin) ? filters.origins.filter((value) => value !== origin) : [...filters.origins, origin] });

  return (
    <aside
      aria-labelledby={variant === "rail" ? "store-filters-title" : undefined}
      aria-label={variant === "sheet" ? "Filtres des articles" : undefined}
      className={`mk-type-native flex flex-col gap-3 ${variant === "rail" ? "border border-mk-line/70 bg-white p-[13px]" : "text-sm [&_label]:py-1 [&_label]:text-sm [&_legend]:text-sm"}`}
    >
      <div className={`${variant === "sheet" ? "hidden" : "flex"} items-center justify-between pb-0.5`}>
        <h2 id="store-filters-title" className="flex items-center gap-2 text-sm leading-5 font-bold text-mk-brown">
          <Icon name="sliders" size={16} decorative />
          Filtres
        </h2>
        <button type="button" onClick={onReset} className={`text-[11px] leading-4 text-mk-brown underline ${FOCUS}`}>
          Réinitialiser
        </button>
      </div>

      {showPromoKinds && (
        <Group title="Type de promo">
          {STORE_PROMO_KINDS.map((kind) => (
            <Radio key={kind.id} name="store-promo-kind" checked={filters.promoKind === kind.id} onChange={() => onChange({ ...filters, promoKind: kind.id })}>
              {kind.label}
            </Radio>
          ))}
        </Group>
      )}

      <Group title="Disponibilité">
        <Checkbox checked={filters.inStock} onChange={() => onChange({ ...filters, inStock: !filters.inStock })}>
          En stock uniquement
        </Checkbox>
      </Group>

      <Group title="Prix">
        {STORE_PRICE_RANGES.map((range) => (
          <Radio key={range.id} name="store-price-range" checked={filters.price === range.id} onChange={() => setPrice(range.id)}>
            {range.label}
          </Radio>
        ))}
      </Group>

      {showOrigins && origins.length > 0 && (
        <Group title="Origine">
          {origins.map((origin) => (
            <Checkbox key={origin} checked={filters.origins.includes(origin)} onChange={() => toggleOrigin(origin)}>
              {origin}
            </Checkbox>
          ))}
        </Group>
      )}
    </aside>
  );
}

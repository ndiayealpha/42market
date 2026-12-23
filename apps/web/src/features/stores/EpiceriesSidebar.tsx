import type { ReactNode } from "react";

import type { MerchantServiceDto } from "@42markets/contracts";

import { STORE_SERVICE_SHORT_LABELS } from "@/src/domain/store";
import type { StoreListingFilters } from "@/src/domain/store-listing";

export interface EpiceriesSidebarCounts {
  open: number;
  quickPickup: number;
  promos: number;
}

export interface EpiceriesSidebarProps {
  filters: StoreListingFilters;
  /** Counts over the shops around, before any filter. */
  counts: EpiceriesSidebarCounts;
  /** Real product origins of the shops around (most shared first). */
  origins: string[];
  /** In-store services at least one shop around declares. */
  services: MerchantServiceDto[];
  onChange: (filters: StoreListingFilters) => void;
}

const CHECKBOX =
  "size-3.5 shrink-0 cursor-pointer appearance-none border border-mk-check bg-white bg-center bg-no-repeat checked:border-mk-brown checked:bg-mk-brown checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 14 14%22><path d=%22M3 7.2l2.6 2.6L11 4.4%22 fill=%22none%22 stroke=%22white%22 stroke-width=%221.8%22/></svg>')] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

function Check({ checked, onToggle, children, trailing, tone = "ink" }: { checked: boolean; onToggle: () => void; children: ReactNode; trailing?: ReactNode; tone?: "ink" | "red" }) {
  return (
    <label className={`flex w-full cursor-pointer items-center gap-2 py-[3px] text-xs leading-[18px] ${tone === "red" ? "text-mk-red" : "text-mk-ink"}`}>
      <input type="checkbox" checked={checked} onChange={onToggle} className={CHECKBOX} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {trailing}
    </label>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1 border-b border-mk-line/50 px-2.5 pt-3 pb-3">
      <legend className="float-left mb-1.5 w-full text-[10px] leading-[15px] font-bold tracking-[0.5px] text-mk-muted uppercase">{title}</legend>
      <div className="clear-both flex flex-col">{children}</div>
    </fieldset>
  );
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

/**
 * Figma left rail of "Toutes les épiceries": the quick filters, the product
 * origins and the in-store services — all real data, all URL filters. A
 * group with nothing to offer is not shown.
 */
export function EpiceriesSidebar({ filters, counts, origins, services, onChange }: EpiceriesSidebarProps) {
  return (
    <aside aria-label="Filtres des épiceries" className="flex flex-col border border-mk-line/70 bg-white p-px">
      <Group title="Filtres rapides">
        <Check
          checked={filters.openNow}
          onToggle={() => onChange({ ...filters, openNow: !filters.openNow })}
          trailing={counts.open > 0 ? <span aria-hidden className="size-1.5 rounded-full bg-mk-forest" /> : undefined}
        >
          Ouvert maintenant
        </Check>
        <Check
          checked={filters.quickPickup}
          onToggle={() => onChange({ ...filters, quickPickup: !filters.quickPickup })}
          trailing={<span className="text-[10px] text-mk-muted">{counts.quickPickup}</span>}
        >
          Retrait &lt; 15 min
        </Check>
        <Check
          tone="red"
          checked={filters.activePromosOnly}
          onToggle={() => onChange({ ...filters, activePromosOnly: !filters.activePromosOnly })}
          trailing={<span className="bg-mk-red-soft px-1.5 text-[10px] leading-4 font-bold text-mk-red">{counts.promos}</span>}
        >
          Promos actives
        </Check>
      </Group>

      {origins.length > 0 && (
        <Group title="Explorer par origine">
          {origins.map((origin) => (
            <Check key={origin} checked={filters.origins.includes(origin)} onToggle={() => onChange({ ...filters, origins: toggle(filters.origins, origin) })}>
              {origin}
            </Check>
          ))}
        </Group>
      )}

      {services.length > 0 && (
        <Group title="Services en boutique">
          {services.map((service) => (
            <Check key={service} checked={filters.services.includes(service)} onToggle={() => onChange({ ...filters, services: toggle(filters.services, service) })}>
              {STORE_SERVICE_SHORT_LABELS[service]}
            </Check>
          ))}
        </Group>
      )}

      <div className="flex flex-col gap-1 bg-mk-page px-2.5 py-3">
        <p className="flex items-center gap-2 text-[11px] leading-4 font-bold text-mk-brown">
          <span aria-hidden className="size-2 rounded-full bg-mk-forest" />
          {counts.open === 1 ? "1 boutique ouverte" : `${counts.open} boutiques ouvertes`}
        </p>
        <p className="text-[10px] leading-[15px] text-mk-muted">Retrait gratuit au comptoir de chaque commerçant.</p>
      </div>
    </aside>
  );
}

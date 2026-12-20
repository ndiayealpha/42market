"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import type { MerchantServiceDto } from "@42markets/contracts";

import { type HomeQuickFilter, type HomeServiceFilter, type HomeStoreFilters, toggleValue } from "@/src/domain/home-store-filters";
import { STORE_SERVICE_SHORT_LABELS } from "@/src/domain/store";

const ICONS = "/figma/home";

/** The Figma services, always offered; the others only once a shop around declares them. */
const FIGMA_SERVICES: MerchantServiceDto[] = ["point-relais-colis", "transfert-argent", "envoi-colis"];
const OTHER_SERVICES: MerchantServiceDto[] = ["boucherie-halal", "cosmetiques"];

/** The service checkboxes offered (besides Click & Collect): the Figma ones, then those a shop around declares. */
export function homeServiceOptions(declaredServices: MerchantServiceDto[]): MerchantServiceDto[] {
  return [...FIGMA_SERVICES, ...OTHER_SERVICES.filter((service) => declaredServices.includes(service))];
}

export interface HomeRailCounts {
  all: number;
  open: number;
  promos: number;
  /** Products added in the last days; null while unknown. */
  newProducts: number | null;
  /** The visitor's favorites (all kinds); null while unknown. */
  favorites: number | null;
}

export interface HomeRailProps {
  filters: HomeStoreFilters;
  onChange: (filters: HomeStoreFilters) => void;
  counts: HomeRailCounts;
  origins: string[];
  clickCollectLabel: string;
  /** Services declared by the shops around (extra checkboxes beyond the Figma ones). */
  declaredServices: MerchantServiceDto[];
  newArrivalsHref: string;
  favoritesHref: string;
}

const ROW = "flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs leading-4 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";

function RowLabel({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- static Figma glyph */}
      <img src={`${ICONS}/${icon}.svg`} alt="" width={16} height={16} className="size-4 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

function Check({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <label className="flex w-full cursor-pointer items-center gap-1.5 text-[11px] leading-[16.5px] text-mk-ink">
      <input type="checkbox" checked={checked} onChange={onToggle} className="size-3.5 shrink-0 cursor-pointer appearance-none border border-mk-check bg-white bg-center bg-no-repeat checked:border-mk-brown checked:bg-mk-brown checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 14 14%22><path d=%22M3 7.2l2.6 2.6L11 4.4%22 fill=%22none%22 stroke=%22white%22 stroke-width=%221.8%22/></svg>')] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown" />
      <span className="min-w-0 truncate">{children}</span>
    </label>
  );
}

function RailGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2.5 border-b border-mk-line/50 px-2.5 pt-2.5 pb-[11px] last:border-b-0">
      <legend className="float-left w-full text-[10px] leading-[15px] font-bold tracking-[0.5px] text-mk-muted uppercase">{title}</legend>
      <div className="clear-both flex flex-col gap-1 border-t border-mk-line/40 pt-[7px]">{children}</div>
    </fieldset>
  );
}

/** Figma "LEFT PERSISTENT RAIL": shortcuts, origin filter, in-store services. Every count is real; a shortcut without data is not shown. */
export function HomeRail({ filters, onChange, counts, origins, clickCollectLabel, declaredServices, newArrivalsHref, favoritesHref }: HomeRailProps) {
  const quick = (value: HomeQuickFilter) => ({
    "aria-pressed": filters.quick === value,
    onClick: () => onChange({ ...filters, quick: value }),
    className: `${ROW} ${filters.quick === value ? "bg-mk-butter font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"}`,
  });
  const toggleService = (service: HomeServiceFilter) => onChange({ ...filters, services: toggleValue(filters.services, service) });

  return (
    <aside aria-label="Raccourcis et filtres des épiceries" className="flex flex-col border border-mk-line/70 bg-white p-px">
      <nav aria-label="Raccourcis" className="flex flex-col gap-0.5 border-b border-mk-line/50 px-2 pt-2 pb-[9px]">
        <button type="button" {...quick("all")}>
          <RowLabel icon="rail-all-stores">Toutes les épiceries</RowLabel>
          <span className="text-[10px] font-semibold text-mk-brown">{counts.all}</span>
        </button>
        <button type="button" {...quick("open")}>
          <RowLabel icon="rail-open-now">Ouvertes maintenant</RowLabel>
          <span className="text-[10px] font-semibold text-mk-forest">{counts.open}</span>
        </button>
        <button type="button" {...quick("promos")}>
          <RowLabel icon="rail-promos">Promos en cours</RowLabel>
          <span className="bg-mk-red px-1.5 py-0.5 text-[10px] font-bold text-white">{counts.promos}</span>
        </button>
        <Link href={newArrivalsHref} className={`${ROW} text-mk-ink hover:bg-mk-page`}>
          <RowLabel icon="rail-new">Les nouveautés</RowLabel>
          {counts.newProducts !== null && counts.newProducts > 0 && (
            <span className="text-[10px] font-semibold text-mk-ink">{counts.newProducts >= 100 ? "100+" : counts.newProducts}</span>
          )}
        </Link>
        <Link href={favoritesHref} className={`${ROW} text-mk-ink hover:bg-mk-page`}>
          <RowLabel icon="rail-favorites">Tous mes favoris</RowLabel>
          {counts.favorites !== null && counts.favorites > 0 && <span className="text-[10px] text-mk-muted">{counts.favorites}</span>}
        </Link>
      </nav>

      {origins.length > 0 && (
        <RailGroup title="Explorer par origine">
          {origins.map((origin) => (
            <Check key={origin} checked={filters.origins.includes(origin)} onToggle={() => onChange({ ...filters, origins: toggleValue(filters.origins, origin) })}>
              {origin}
            </Check>
          ))}
        </RailGroup>
      )}

      <RailGroup title="Services en boutique">
        <Check checked={filters.services.includes("click-collect")} onToggle={() => toggleService("click-collect")}>
          {clickCollectLabel}
        </Check>
        {homeServiceOptions(declaredServices).map((service) => (
          <Check key={service} checked={filters.services.includes(service)} onToggle={() => toggleService(service)}>
            {STORE_SERVICE_SHORT_LABELS[service]}
          </Check>
        ))}
      </RailGroup>
    </aside>
  );
}

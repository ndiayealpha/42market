"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { RAIL_ROW, RAIL_ROW_ACTIVE, RAIL_ROW_IDLE, RailCheck, RailGroup, RailShell } from "@/src/components/molecules/RailFilters/RailFilters";
import { type HomeQuickFilter, type HomeServiceFilter, type HomeStoreFilters, toggleValue } from "@/src/domain/home-store-filters";
import { STORE_SERVICE_FILTER_LABELS, STORE_SERVICE_FILTERS } from "@/src/domain/store";
import type { OriginContinentGroup } from "@/src/domain/store-origins";

import { HomeOriginTree } from "./HomeOriginTree";

const ICONS = "/figma/home";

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
  /** The real product origins of the shops around, by continent. */
  origins: OriginContinentGroup[];
  newArrivalsHref: string;
  favoritesHref: string;
}

function RowLabel({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- static Figma glyph */}
      <img src={`${ICONS}/${icon}.svg`} alt="" width={16} height={16} className="size-4 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

/**
 * Figma "LEFT PERSISTENT RAIL": shortcuts, origin filter (continent → country),
 * in-store services. Every count is real; a shortcut without data is not shown
 * (no "Meilleures ventes": there is no best-seller ranking across the shops).
 */
export function HomeRail({ filters, onChange, counts, origins, newArrivalsHref, favoritesHref }: HomeRailProps) {
  const quick = (value: HomeQuickFilter) => ({
    "aria-pressed": filters.quick === value,
    onClick: () => onChange({ ...filters, quick: value }),
    className: `${RAIL_ROW} ${filters.quick === value ? RAIL_ROW_ACTIVE : RAIL_ROW_IDLE}`,
  });
  const toggleService = (service: HomeServiceFilter) => onChange({ ...filters, services: toggleValue(filters.services, service) });

  return (
    <RailShell label="Raccourcis et filtres des épiceries">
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
        <Link href={newArrivalsHref} className={`${RAIL_ROW} ${RAIL_ROW_IDLE}`}>
          <RowLabel icon="rail-new">Les nouveautés</RowLabel>
          {counts.newProducts !== null && counts.newProducts > 0 && (
            <span className="text-[10px] font-semibold text-mk-ink">{counts.newProducts >= 100 ? "100+" : counts.newProducts}</span>
          )}
        </Link>
        <Link href={favoritesHref} className={`${RAIL_ROW} ${RAIL_ROW_IDLE}`}>
          <RowLabel icon="rail-favorites">Tous mes favoris</RowLabel>
          {counts.favorites !== null && counts.favorites > 0 && <span className="text-[10px] text-mk-muted">{counts.favorites}</span>}
        </Link>
      </nav>

      {origins.length > 0 && (
        <RailGroup as="fieldset" title="Explorer par origine">
          <HomeOriginTree groups={origins} selected={filters.origins} onToggle={(origin) => onChange({ ...filters, origins: toggleValue(filters.origins, origin) })} />
        </RailGroup>
      )}

      <RailGroup as="fieldset" title="Services en boutique" contentClassName="pt-1.5 gap-[6.5px]">
        {STORE_SERVICE_FILTERS.map((service) => (
          <RailCheck key={service} checked={filters.services.includes(service)} onChange={() => toggleService(service)}>
            {STORE_SERVICE_FILTER_LABELS[service]}
          </RailCheck>
        ))}
      </RailGroup>
    </RailShell>
  );
}

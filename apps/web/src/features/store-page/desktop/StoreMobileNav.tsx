"use client";

import type { ReactNode } from "react";

import type { CatalogScope } from "@/src/domain/catalog";
import type { StoreCatalogView } from "@/src/domain/store-catalog-filters";
import type { Category } from "@/src/domain/store-merchandising";
import { formatNumber } from "@/src/lib/format";

import { STORE_ICONS } from "./aisle-icons";
import { AisleGlyph, Glyph } from "./StoreSidebar";

/** What the store catalogue shows: the whole store or one aisle (and sub-aisle), in one of the left-rail views. */
export interface StoreCatalogSelection {
  scope: CatalogScope;
  subcategory?: string;
  view: StoreCatalogView;
}

export interface StoreMobileNavProps {
  aisles: Category[];
  isAislesLoading: boolean;
  scope: CatalogScope;
  subcategory?: string;
  view: StoreCatalogView;
  dealsCount?: number;
  newCount?: number;
  /** A chip was tapped: the catalogue below changes in place, on the same page. */
  onSelect: (selection: StoreCatalogSelection) => void;
}

const ROW = "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const CHIP = "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";
const SUB_CHIP = `${CHIP} h-8 text-xs`;

function Chip({ active, onClick, icon, children, count }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode; count?: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`${CHIP} ${active ? "border-mk-brown bg-mk-butter text-mk-brown" : "border-mk-line bg-white text-mk-ink"}`}>
      {icon}
      {children}
      {count}
    </button>
  );
}

function Count({ value, className }: { value?: number; className: string }) {
  if (!value) return null;
  return <span className={`rounded-full px-1.5 text-[11px] leading-[18px] font-bold text-white ${className}`}>{formatNumber(value)}</span>;
}

/**
 * The desktop sidebar's shortcuts and aisle tree (`StoreSidebar`), for
 * phones: two rows of chips with the same Figma glyphs, then the open
 * aisle's sub-aisles. Unlike the sidebar's links, a chip filters the
 * catalogue in place: the visitor stays on the page, the chip stays lit.
 * In the "Bons plans" view, an aisle narrows the promotions (no sub-aisles),
 * as the desktop tree does.
 */
export function StoreMobileNav({ aisles, isAislesLoading, scope, subcategory, view, dealsCount, newCount, onSelect }: StoreMobileNavProps) {
  const isDeals = view === "bons-plans";
  const activeAisleId = scope.type === "rayon" ? scope.slug : undefined;
  const visibleAisles = aisles.filter((aisle) => aisle.variant !== "deals");
  const activeAisle = visibleAisles.find((aisle) => aisle.id === activeAisleId);
  const subcategories = isDeals ? [] : (activeAisle?.subcategories ?? []);
  // Nouveautés / meilleures ventes are store-wide lists: picking an aisle from them goes back to the plain catalogue.
  const aisleView: StoreCatalogView = isDeals ? "bons-plans" : "tout";
  const shortcut = (target: StoreCatalogView) => onSelect({ scope: { type: "all" }, view: target });
  const pickAisle = (id: string) =>
    onSelect(id === activeAisleId && !subcategory ? { scope: { type: "all" }, view: aisleView } : { scope: { type: "rayon", slug: id }, view: aisleView });

  return (
    <div className="flex flex-col gap-2.5">
      <div role="group" aria-label="Raccourcis de l'épicerie" className={ROW}>
        <Chip active={scope.type === "all" && view === "tout"} onClick={() => shortcut("tout")} icon={<Glyph src={`${STORE_ICONS}/grid.svg`} />}>
          Tout le rayon
        </Chip>
        <Chip active={isDeals} onClick={() => shortcut("bons-plans")} icon={<Glyph src={`${STORE_ICONS}/percent.svg`} />} count={<Count value={dealsCount} className="bg-mk-red" />}>
          Bons plans
        </Chip>
        <Chip active={view === "nouveautes"} onClick={() => shortcut("nouveautes")} icon={<Glyph src={`${STORE_ICONS}/sparkles.svg`} />} count={<Count value={newCount} className="bg-mk-sky-strong" />}>
          Nouveautés
        </Chip>
        <Chip active={view === "meilleures-ventes"} onClick={() => shortcut("meilleures-ventes")} icon={<Glyph src={`${STORE_ICONS}/star.svg`} />}>
          Meilleures ventes
        </Chip>
      </div>

      <div role="group" aria-label="Rayons de l'épicerie" className={ROW}>
        {isAislesLoading
          ? Array.from({ length: 5 }).map((_, index) => <span key={index} aria-hidden className="h-9 w-28 shrink-0 animate-pulse rounded-full bg-mk-line/40" />)
          : visibleAisles.map((aisle) => (
              <Chip key={aisle.id} active={aisle.id === activeAisleId} onClick={() => pickAisle(aisle.id)} icon={<AisleGlyph aisle={aisle} />}>
                {aisle.label}
              </Chip>
            ))}
      </div>

      {activeAisle && subcategories.length > 0 && (
        <div role="group" aria-label={`Sous-rayons ${activeAisle.label}`} className={ROW}>
          <button
            type="button"
            aria-pressed={!subcategory}
            onClick={() => onSelect({ scope: { type: "rayon", slug: activeAisle.id }, view: "tout" })}
            className={`${SUB_CHIP} ${!subcategory ? "border-mk-cocoa bg-mk-cocoa text-white" : "border-mk-line bg-white text-mk-ink"}`}
          >
            Tous
          </button>
          {subcategories.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={subcategory === name}
              onClick={() => onSelect({ scope: { type: "rayon", slug: activeAisle.id }, subcategory: name, view: "tout" })}
              className={`${SUB_CHIP} ${subcategory === name ? "border-mk-cocoa bg-mk-cocoa text-white" : "border-mk-line bg-white text-mk-ink"}`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

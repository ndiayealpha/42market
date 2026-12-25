import Link from "next/link";

import { RAIL_ROW, RAIL_ROW_ACTIVE, RAIL_ROW_IDLE, RailCheck, RailGroup, RailShell } from "@/src/components/molecules/RailFilters/RailFilters";
import { toggleFavoriteStore, type FavoritesCounts, type FavoritesTab } from "@/src/domain/favorites";
import type { OriginOption } from "@/src/domain/store-origins";
import { MaskIcon } from "@/src/features/home/MaskIcon";

export interface FavoritesRailStoreOption {
  slug: string;
  name: string;
  /** Favorite products of this shop. */
  count: number;
}

export interface FavoritesRailProps {
  activeTab: FavoritesTab;
  counts: FavoritesCounts;
  getTabHref: (tab: FavoritesTab) => string;
  /** The shops of the favorite products ("Épiceries"), Produits tab only. */
  storeOptions: FavoritesRailStoreOption[];
  /** The `boutiques=` filter; empty = every shop (all checked). */
  selectedStoreSlugs: string[];
  onStoreSlugsChange: (slugs: string[]) => void;
  /** The origins of the shops on the tab ("Origine des boutiques"), with the checked ones. */
  origins: OriginOption[];
  selectedOrigins: string[];
  onOriginsChange: (origins: string[]) => void;
}

const TABS: { tab: FavoritesTab; label: string; icon: string; activeIconClassName: string }[] = [
  { tab: "produits", label: "Produits", icon: "/figma/home/rail-favorites.svg", activeIconClassName: "text-mk-red" },
  { tab: "epiceries", label: "Épiceries", icon: "/figma/home/rail-all-stores.svg", activeIconClassName: "text-mk-brown" },
  { tab: "recettes", label: "Recettes", icon: "/figma/home/rail-recipes.svg", activeIconClassName: "text-mk-brown" },
];

function countFor(tab: FavoritesTab, counts: FavoritesCounts): number {
  if (tab === "produits") return counts.products;
  if (tab === "epiceries") return counts.stores;
  return counts.recipes;
}

/**
 * Figma left rail "Navigation Favoris & Filtres" (≥1024px, where it replaces the
 * tab row): the three favorites tabs with their counts (same links), the shops
 * of the favorite products (the `boutiques=` filter, every shop checked until one
 * is unchecked) and the origins of the shops (`origine=`). A group with nothing
 * to offer is not shown.
 */
export function FavoritesRail({
  activeTab,
  counts,
  getTabHref,
  storeOptions,
  selectedStoreSlugs,
  onStoreSlugsChange,
  origins,
  selectedOrigins,
  onOriginsChange,
}: FavoritesRailProps) {
  const allSlugs = storeOptions.map((option) => option.slug);
  const toggleOrigin = (origin: string) => onOriginsChange(selectedOrigins.includes(origin) ? selectedOrigins.filter((value) => value !== origin) : [...selectedOrigins, origin]);

  return (
    <RailShell label="Navigation et filtres des favoris">
      <RailGroup title="Mes favoris" label="Mes favoris" pt="pt-[12.5px]">
        <ul className="flex flex-col gap-0.5">
          {TABS.map(({ tab, label, icon, activeIconClassName }) => {
            const active = tab === activeTab;
            return (
              <li key={tab}>
                <Link href={getTabHref(tab)} aria-current={active ? "page" : undefined} className={`${RAIL_ROW} ${active ? RAIL_ROW_ACTIVE : RAIL_ROW_IDLE}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    <MaskIcon src={icon} size={16} className={active ? activeIconClassName : "text-mk-brown"} />
                    <span className="truncate">{label}</span>
                  </span>
                  <span className={`text-[10px] ${active ? "font-semibold text-mk-brown" : "text-mk-muted"}`}>{countFor(tab, counts)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </RailGroup>

      {activeTab === "produits" && storeOptions.length > 0 && (
        <RailGroup as="fieldset" title="Épiceries" contentClassName="pt-1.5 gap-1.5">
          {storeOptions.map((option) => (
            <RailCheck
              key={option.slug}
              size="lg"
              checked={selectedStoreSlugs.length === 0 || selectedStoreSlugs.includes(option.slug)}
              onChange={() => onStoreSlugsChange(toggleFavoriteStore(allSlugs, selectedStoreSlugs, option.slug))}
              count={option.count}
            >
              {option.name}
            </RailCheck>
          ))}
        </RailGroup>
      )}

      {activeTab !== "recettes" && origins.length > 0 && (
        <RailGroup as="fieldset" title="Origine des boutiques">
          {origins.map(({ origin }) => (
            <RailCheck key={origin} checked={selectedOrigins.includes(origin)} onChange={() => toggleOrigin(origin)}>
              {origin}
            </RailCheck>
          ))}
        </RailGroup>
      )}
    </RailShell>
  );
}

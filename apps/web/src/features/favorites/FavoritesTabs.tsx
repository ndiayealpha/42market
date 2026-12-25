import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { FavoritesCounts, FavoritesTab } from "@/src/domain/favorites";
import { formatRelativeTime } from "@/src/lib/format";

export interface FavoritesTabsProps {
  active: FavoritesTab;
  counts: FavoritesCounts;
  getTabHref: (tab: FavoritesTab) => string;
  lastSyncedAtIso: string;
  now: Date;
}

const TABS: { tab: FavoritesTab; label: string }[] = [
  { tab: "produits", label: "Produits" },
  { tab: "epiceries", label: "Épiceries" },
  { tab: "recettes", label: "Recettes" },
];

function countFor(tab: FavoritesTab, counts: FavoritesCounts): number {
  if (tab === "produits") return counts.products;
  if (tab === "epiceries") return counts.stores;
  return counts.recipes;
}

/** `role="tablist"`/`role="tab"`/`aria-selected` on navigating `Link`s — same convention as `AuthTabs`/`DayTabs`, replacing this page's earlier `<nav>+aria-current` fallback now that the spec explicitly calls for the ARIA tablist pattern here. */
export function FavoritesTabs({ active, counts, getTabHref, lastSyncedAtIso, now }: FavoritesTabsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
      {/* Scrolls sideways on a narrow phone instead of widening the page. From 1024px the left rail carries the same links. */}
      <div role="tablist" aria-label="Favoris" className="-mx-4 flex max-w-[calc(100%+2rem)] items-center gap-4 overflow-x-auto px-4 sm:mx-0 sm:max-w-none sm:gap-6 sm:overflow-visible sm:px-0 lg:hidden">
        {TABS.map(({ tab, label }) => {
          const isActive = tab === active;
          const count = countFor(tab, counts);
          return (
            <Link
              key={tab}
              href={getTabHref(tab)}
              role="tab"
              aria-selected={isActive}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 pb-2 text-lg font-bold transition-colors sm:text-[22px] ${
                isActive ? "border-foreground-strong text-foreground-strong" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
              <span
                className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm ${
                  isActive ? "bg-foreground-strong text-white" : "bg-catalog-chip text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Global, not produits-only — the sync status describes the whole Favoris catalog, not one tab's data. */}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon name="refresh" size={14} decorative />
        Stocks synchronisés <time dateTime={lastSyncedAtIso}>{formatRelativeTime(lastSyncedAtIso, now)}</time>
      </p>
    </div>
  );
}

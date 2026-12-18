import { FilterChip } from "@/src/components/atoms/FilterChip/FilterChip";
import { Select } from "@/src/components/atoms/Select/Select";
import { SEARCH_SORT_CONFIG, type SearchSortOption } from "@/src/domain/search";

const SORT_OPTIONS = (Object.keys(SEARCH_SORT_CONFIG) as SearchSortOption[]).map((value) => ({
  value,
  label: SEARCH_SORT_CONFIG[value].label,
}));

export interface SearchFilterBarOverrides {
  promoOnly?: boolean;
  storeSlug?: string;
}

export interface SearchFilterBarProps {
  promoOnly: boolean;
  storeSlug: string;
  sort: SearchSortOption;
  /** Count of every store currently in the result set — the "Toutes les épiceries" chip's own `{n}`. */
  totalStoresCount: number;
  buildHref: (overrides: SearchFilterBarOverrides) => string;
  onSortChange: (sort: SearchSortOption) => void;
}

/** R3 — URL-driven filter chips (never client-only state) plus the sort `Select`, same `buildHref(overrides)` idiom as `FavoritesView`/`NotificationsView`. */
export function SearchFilterBar({
  promoOnly,
  storeSlug,
  sort,
  totalStoresCount,
  buildHref,
  onSortChange,
}: SearchFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-2">
        <FilterChip href={buildHref({ storeSlug: "all" })} label={`Toutes les épiceries ${totalStoresCount}`} isActive={storeSlug === "all"} />
        <FilterChip href={buildHref({ promoOnly: !promoOnly })} icon="tag" label="Promo en cours" isActive={promoOnly} />
      </div>
      <Select icon="sort" options={SORT_OPTIONS} value={sort} onChange={onSortChange} aria-label="Trier les résultats" className="ml-auto" />
    </div>
  );
}

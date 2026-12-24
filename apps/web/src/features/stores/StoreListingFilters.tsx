import { Select } from "@/src/components/atoms/Select/Select";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { STORE_LISTING_SORT_OPTIONS, type StoreListingFilters as StoreListingFiltersValue, type StoreListingSort } from "@/src/domain/store-listing";

const ALL_NEIGHBORHOODS_VALUE = "all";

const TOGGLES: { key: "openNow" | "activePromosOnly"; label: string }[] = [
  { key: "openNow", label: "Ouvert maintenant" },
  { key: "activePromosOnly", label: "Promos actives" },
];

export interface StoreListingFiltersProps {
  neighborhoods: string[];
  filters: StoreListingFiltersValue;
  sort: StoreListingSort;
  onNeighborhoodChange: (neighborhood: string | null) => void;
  onToggleChange: (key: "openNow" | "activePromosOnly", value: boolean) => void;
  onSortChange: (sort: StoreListingSort) => void;
  /** Extra classes on the 3 toggles — the listing hides them on desktop, where the left rail carries them. */
  togglesClassName?: string;
}

/** The filter bar above the store grid — every control is URL-driven (the page reloads its data on change), never client-side-only state. */
export function StoreListingFilters({
  neighborhoods,
  filters,
  sort,
  onNeighborhoodChange,
  onToggleChange,
  onSortChange,
  togglesClassName = "",
}: StoreListingFiltersProps) {
  const neighborhoodOptions = [
    { value: ALL_NEIGHBORHOODS_VALUE, label: `Tous les quartiers (${neighborhoods.length})` },
    ...neighborhoods.map((neighborhood) => ({ value: neighborhood, label: neighborhood })),
  ];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-4">
        <Select
          icon="location"
          aria-label="Filtrer par quartier"
          value={filters.neighborhood ?? ALL_NEIGHBORHOODS_VALUE}
          onChange={(value) => onNeighborhoodChange(value === ALL_NEIGHBORHOODS_VALUE ? null : value)}
          options={neighborhoodOptions}
        />

        {TOGGLES.map((toggle) => (
          <label key={toggle.key} className={`flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground-strong ${togglesClassName}`}>
            <Switch aria-label={toggle.label} checked={filters[toggle.key]} onChange={(checked) => onToggleChange(toggle.key, checked)} />
            {toggle.label}
          </label>
        ))}
      </div>

      {/* No "Carte" view until a real multi-shop map exists (the old one was an empty placeholder). */}
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Select icon="sort" aria-label="Trier les épiceries" value={sort} onChange={onSortChange} options={STORE_LISTING_SORT_OPTIONS} />
      </div>
    </div>
  );
}

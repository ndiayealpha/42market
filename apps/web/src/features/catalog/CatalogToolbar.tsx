import { SegmentedControl } from "@/src/components/atoms/SegmentedControl/SegmentedControl";
import type { CatalogSortOption } from "@/src/domain/catalog";
import { getPickupAvailabilityLabel } from "@/src/domain/catalog";
import { formatNumber } from "@/src/lib/format";

export interface CatalogToolbarProps {
  displayedCount: number;
  totalCount: number;
  isOpen: boolean;
  /** "15–20 min" — platform rules (`usePickupTime`), never a per-page constant. */
  pickupTime: string;
  /** False when the shop never set its opening hours (not orderable). */
  hasOpeningHours?: boolean;
  sort: CatalogSortOption;
  onSortChange: (sort: CatalogSortOption) => void;
}

const SORT_OPTIONS = [
  { value: "populaires" as const, label: "Populaires" },
  { value: "nouveautes" as const, label: "Nouveautés" },
];

export function CatalogToolbar({ displayedCount, totalCount, isOpen, pickupTime, hasOpeningHours = true, sort, onSortChange }: CatalogToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {formatNumber(displayedCount)} produits affichés • {formatNumber(totalCount)} références disponibles en rayon •{" "}
        <span className={`font-medium ${hasOpeningHours ? "text-success" : "text-muted-foreground"}`}>
          <span aria-hidden>●</span> {getPickupAvailabilityLabel(isOpen, pickupTime, hasOpeningHours)}
        </span>
      </p>
      <SegmentedControl options={SORT_OPTIONS} value={sort} onChange={onSortChange} ariaLabel="Trier les produits" />
    </div>
  );
}

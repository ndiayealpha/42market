import { formatCompareAtPrice } from "@/src/domain/product-detail";
import { computeUnitPricePerKg, formatPrice, formatUnitPrice, formatVatRate } from "@/src/lib/format";

export interface PriceCardProps {
  price: number;
  compareAtPrice?: number;
  /** Precomputed by the view model (`computeSavings`) — never recomputed here. */
  savings?: number;
  vatRatePercent: number;
  /** `formatUnitPrice` only has a per-kg wording; a `"ml"` basis has no matching formatter in `format.ts` yet, so the line is simply omitted rather than mislabeling a volume as a weight (see Page P compte-rendu). */
  unitBasis?: { quantity: number; unit: "g" | "ml" };
  packagingLabel: string;
}

/** P5 (Figma "Détail produit") — bordered box: price, struck-through compare-at, "Économie" chip, unit price + VAT on the left; the packaging on the right. */
export function PriceCard({ price, compareAtPrice, savings, vatRatePercent, unitBasis, packagingLabel }: PriceCardProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border border-mk-line p-4 sm:px-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[32px] leading-none font-bold text-mk-brown">{formatPrice(price)}</span>
          {compareAtPrice != null && (
            <del className="text-lg text-mk-muted">
              <span className="sr-only">Prix initial </span>
              {formatCompareAtPrice(compareAtPrice)}
            </del>
          )}
          {savings != null && (
            <span className="self-center bg-mk-red-soft px-2 py-0.5 text-sm font-semibold text-mk-red">Économie : {formatPrice(savings)}</span>
          )}
        </div>

        <p className="text-sm text-mk-muted">
          {unitBasis?.unit === "g" && (
            <>
              <span className="font-semibold text-mk-ink">{formatUnitPrice(computeUnitPricePerKg(price, unitBasis.quantity))}</span>
              {" • "}
            </>
          )}
          {formatVatRate(vatRatePercent)}
        </p>
      </div>

      <div className="flex flex-col items-start gap-1.5 sm:items-end">
        <span className="text-xs text-mk-muted">Conditionnement</span>
        <span className="border border-mk-line bg-mk-page px-3 py-1.5 text-sm font-semibold text-mk-ink">{packagingLabel}</span>
      </div>
    </div>
  );
}

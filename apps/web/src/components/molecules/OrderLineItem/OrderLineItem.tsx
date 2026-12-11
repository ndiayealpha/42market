import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { computeLineTotal, type CartLine } from "@/src/domain/cart";
import { formatPrice } from "@/src/lib/format";

export interface OrderLineItemProps {
  line: Pick<CartLine, "id" | "name" | "packagingLabel" | "quantity" | "unitPrice" | "image" | "accrocheLabel">;
  className?: string;
  /** N2 (2026-11-17 UAT): Page S's "Articles réservés" drops the green provenance claim — Page K's cart/recap keep it. */
  hideAccrocheLabel?: boolean;
  /** The shop marked it missing: kept in the list for transparency, price struck through (not charged). */
  isUnavailable?: boolean;
}

/** The one cart-line row shared by Page K's recap and Page S's "Articles réservés" (rule: "même composant, mêmes lignes" — fixes incohérence #5's "3 articles" vs "3 références" by leaving the count label to the caller). Nothing like it existed before (Phase 0 audit). */
export function OrderLineItem({ line, className = "", hideAccrocheLabel = false, isUnavailable = false }: OrderLineItemProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <ProductImage src={line.image.src} alt={line.image.alt} aspectRatio="1/1" sizes="48px" className="h-12 w-12 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-heading text-sm font-bold text-foreground-strong">
          {line.name}
          {line.quantity > 1 ? ` × ${line.quantity}` : ""}
        </p>
        <p className="truncate text-xs text-muted-foreground">{line.packagingLabel}</p>
        {!hideAccrocheLabel && line.accrocheLabel && <p className="text-xs font-semibold text-success">{line.accrocheLabel}</p>}
        {isUnavailable && <p className="text-xs font-semibold text-danger">Indisponible : non facturé</p>}
      </div>
      <p className={`shrink-0 text-sm font-bold ${isUnavailable ? "text-muted-foreground line-through" : "text-foreground-strong"}`}>
        {isUnavailable && <span className="sr-only">Non facturé : </span>}
        {formatPrice(computeLineTotal(line))}
      </p>
    </div>
  );
}

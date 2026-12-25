import { computeDiscountPercent } from "@/src/domain/catalog";
import { formatPromoBadge } from "@/src/domain/promotions";
import { formatPrice } from "@/src/lib/format";

export interface ProductPriceProps {
  price: number;
  /** The crossed-out regular price; ignored unless it is above `price`. */
  compareAtPrice?: number | null;
  /** "md": 15px (home tiles and rails). "sm": 14px (the narrower deal and arrival cards). */
  size?: "sm" | "md";
  /** "/ 500g", printed after the price. */
  suffix?: string;
  /** The "-33%" pill after the prices. Off where the photo already carries the discount. */
  badge?: boolean;
  /** Colors for a surface the theme picks (a home tile); without them, the site's: red price while discounted, muted crossed-out price, red pill. */
  colors?: { price: string; compareAt: string; badgeBg: string; badgeFg: string };
}

const SIZES = {
  md: { price: "text-[15px] leading-5", compareAt: "text-[11px] leading-4", badge: "text-[10px] leading-[15px]" },
  sm: { price: "text-sm leading-5", compareAt: "text-[10px] leading-[14px]", badge: "text-[9px] leading-[13px]" },
} as const;

/** The percentage off when `compareAtPrice` really is above `price`, else null (rounded like every other discount of the app). */
export function discountOf(price: number, compareAtPrice?: number | null): number | null {
  if (compareAtPrice == null || compareAtPrice <= price) return null;
  return computeDiscountPercent(price, compareAtPrice) || null;
}

/** The one price of every product card: the price, the crossed-out regular price and the percentage off, when there is a real discount. */
export function ProductPrice({ price, compareAtPrice, size = "md", suffix, badge = true, colors }: ProductPriceProps) {
  const discounted = compareAtPrice != null && compareAtPrice > price;
  const percent = discountOf(price, compareAtPrice);
  const classes = SIZES[size];

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span className={`${classes.price} font-bold ${colors ? "" : discounted ? "text-mk-red" : "text-mk-brown"}`} style={colors ? { color: colors.price } : undefined}>
        {formatPrice(price)}
      </span>
      {discounted && (
        <s className={`${classes.compareAt} line-through ${colors ? "" : "text-mk-muted"}`} style={colors ? { color: colors.compareAt } : undefined}>
          <span className="sr-only">au lieu de </span>
          {formatPrice(compareAtPrice)}
        </s>
      )}
      {badge && percent !== null && (
        <span
          className={`px-1 ${classes.badge} font-bold ${colors ? "" : "bg-mk-red text-white"}`}
          style={colors ? { background: colors.badgeBg, color: colors.badgeFg } : undefined}
        >
          {formatPromoBadge({ kind: "percent", percent })}
        </span>
      )}
      {suffix && <span className={`${classes.compareAt} text-mk-muted`}>{suffix}</span>}
    </span>
  );
}

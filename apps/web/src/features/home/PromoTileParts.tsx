import Link from "next/link";

import { ProductPrice } from "@/src/components/atoms/ProductPrice/ProductPrice";
import type { HomePromoTileItem, HomePromoTileTarget } from "@/src/domain/home-promos";

/**
 * The whole tile as one link (an overlay above its content), named after what
 * it leads to. Not rendered in the admin preview. `clone`: the tile is the
 * rail's hidden loop copy — clickable, but out of the tab order.
 */
export function PromoTileLink({ item, preview, clone }: { item: HomePromoTileItem; preview: boolean; clone?: boolean }) {
  if (preview || !item.href) return null;
  return (
    <Link
      href={item.href}
      aria-label={item.linkLabel}
      tabIndex={clone ? -1 : undefined}
      rel={item.external ? "noopener noreferrer" : undefined}
      className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-mk-brown"
    />
  );
}

export interface PromoTileTargetColors {
  title: string;
  text: string;
  price: string;
  badgeBg: string;
  badgeFg: string;
}

/** The shop's name and city, or the product's name, shop and real prices — read from the database, never typed. */
export function PromoTileTarget({ target, title, colors }: { target: HomePromoTileTarget; title: string; colors: PromoTileTargetColors }) {
  // The block's own title is often the name already: don't say it twice.
  const sameAsTitle = (name: string) => name.trim().toLowerCase() === title.trim().toLowerCase();

  if (target.kind === "SHOP") {
    const line = [sameAsTitle(target.name) ? null : target.name, target.city].filter(Boolean).join(" · ");
    return line ? (
      <p className="w-full truncate text-[11px] leading-[16.5px] font-semibold" style={{ color: colors.text }}>
        {line}
      </p>
    ) : null;
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-0.5">
      <p className="w-full truncate text-[11px] leading-[16.5px]" style={{ color: colors.text }}>
        {sameAsTitle(target.name) ? target.shopName : `${target.name} · ${target.shopName}`}
      </p>
      <ProductPrice price={target.price} compareAtPrice={target.compareAtPrice} colors={{ price: colors.price, compareAt: colors.text, badgeBg: colors.badgeBg, badgeFg: colors.badgeFg }} />
    </div>
  );
}

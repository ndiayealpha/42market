import type { Metadata } from "next";

import { canEditStock, parseStockFilter, parseStockSort, PRODUCT_TAG_OPTIONS } from "@/src/domain/merchant-stock";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantStocksView } from "@/src/features/merchant-dashboard/MerchantStocksView";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  searchParams: Promise<{ filtre?: string; rayon?: string; badge?: string; tri?: string; produit?: string }>;
}

export const metadata: Metadata = {
  title: "Stocks | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/**
 * Merchant-only (role-gated, see `verifyMerchantSession`) — the one "Stocks"
 * page behind all 6 chips (actifs/stock-bas/rupture/promo/date-courte/
 * nouveautes) plus the inventory filters (`rayon`, `badge`, `tri`), all
 * URL-driven so a filtered view survives a trip to a fiche produit.
 */
export default async function MerchantStocksPage({ searchParams }: PageProps) {
  await verifyMerchantSession(routes.commercant.stocks);
  const [{ filtre, rayon, badge, tri, produit }, { activeShop }] = await Promise.all([searchParams, resolveActiveShop()]);
  const tag = PRODUCT_TAG_OPTIONS.find((option) => option.value === badge)?.value;

  return (
    <MerchantStocksView
      activeFilter={parseStockFilter(filtre)}
      rayon={rayon?.trim() || undefined}
      tag={tag}
      sort={parseStockSort(tri)}
      productId={produit?.trim() || undefined}
      canWrite={canEditStock(activeShop)}
      shop={activeShop ? { slug: activeShop.slug, name: activeShop.name, status: activeShop.status } : null}
    />
  );
}

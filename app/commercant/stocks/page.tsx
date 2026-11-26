import type { Metadata } from "next";

import { parseStockFilter } from "@/src/domain/merchant-stock";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantStocksView } from "@/src/features/merchant-dashboard/MerchantStocksView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  searchParams: Promise<{ filtre?: string }>;
}

export const metadata: Metadata = {
  title: "Stocks | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** Merchant-only (role-gated, see `verifyMerchantSession`) — the one "Stocks" page behind all 6 filter chips (actifs/stock-bas/rupture/promo/date-courte/nouveautes), same URL-driven-filter pattern as Notifications/Favoris. */
export default async function MerchantStocksPage({ searchParams }: PageProps) {
  await verifyMerchantSession(routes.commercant.stocks);
  const { filtre } = await searchParams;

  return <MerchantStocksView activeFilter={parseStockFilter(filtre)} />;
}

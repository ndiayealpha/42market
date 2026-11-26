import type { Metadata } from "next";

import { parseOrderFilter } from "@/src/domain/merchant-orders";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrdersView } from "@/src/features/merchant-dashboard/MerchantOrdersView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  searchParams: Promise<{ filtre?: string }>;
}

export const metadata: Metadata = {
  title: "Commandes | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** Merchant-only (role-gated) — the one "Commandes" page behind all 4 filter chips (toutes/à préparer/prêt/terminé), same URL-driven-filter pattern as the Stocks screen. */
export default async function MerchantOrdersPage({ searchParams }: PageProps) {
  await verifyMerchantSession(routes.commercant.orders);
  const { filtre } = await searchParams;

  return <MerchantOrdersView activeFilter={parseOrderFilter(filtre)} />;
}

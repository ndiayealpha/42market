import type { Metadata } from "next";

import { parseOrderFilter, parseOrderListFilters } from "@/src/domain/merchant-orders";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrdersView } from "@/src/features/merchant-dashboard/MerchantOrdersView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  searchParams: Promise<{ filtre?: string; creneau?: string; etat?: string }>;
}

export const metadata: Metadata = {
  title: "Commandes | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** Merchant-only (role-gated) — the one "Commandes" page behind all 4 tabs (toutes/à préparer/prêt/terminé) and the filters panel, all URL-driven. */
export default async function MerchantOrdersPage({ searchParams }: PageProps) {
  await verifyMerchantSession(routes.commercant.orders);
  const { filtre, creneau, etat } = await searchParams;
  const activeFilter = parseOrderFilter(filtre);
  const filters = parseOrderListFilters(creneau, etat);

  // Keyed by the URL state: a new tab or filter set starts again at page 1.
  return <MerchantOrdersView key={`${activeFilter}|${filters.slot}|${filters.states.join(",")}`} activeFilter={activeFilter} filters={filters} />;
}

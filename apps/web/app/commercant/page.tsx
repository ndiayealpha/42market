import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantDashboardView } from "@/src/features/merchant-dashboard/MerchantDashboardView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Tableau de bord | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** Merchant dashboard — commandes du jour, alertes stock et chiffre d'affaires, all real counts/sums over the mock repositories (see `domain/merchant-dashboard`). */
export default async function MerchantDashboardPage() {
  const { user, activeShop } = await verifyMerchantSession(routes.commercant.root);

  return <MerchantDashboardView userId={user.id} canManageShop={activeShop.role !== "MEMBER"} />;
}

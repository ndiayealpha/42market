import type { Metadata } from "next";

import { canEditStock } from "@/src/domain/merchant-stock";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantProductCreateView } from "@/src/features/merchant-dashboard/MerchantProductCreateView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Ajouter un produit | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantProductCreatePage() {
  const { activeShop } = await verifyMerchantSession(routes.commercant.stockNew);
  return <MerchantProductCreateView canWrite={canEditStock(activeShop)} />;
}

import type { Metadata } from "next";

import { canEditStock } from "@/src/domain/merchant-stock";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantProductSheetView } from "@/src/features/merchant-dashboard/MerchantProductSheetView";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Fiche produit | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantProductSheetPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.stockDetail(id));
  const { activeShop } = await resolveActiveShop();

  return <MerchantProductSheetView itemId={id} canWrite={canEditStock(activeShop)} />;
}

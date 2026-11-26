import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantProductSheetView } from "@/src/features/merchant-dashboard/MerchantProductSheetView";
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

  return <MerchantProductSheetView itemId={id} />;
}

import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrderPackingView } from "@/src/features/merchant-dashboard/MerchantOrderPackingView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Emballage de la commande | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantOrderPackingPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.orderPacking(id));

  return <MerchantOrderPackingView orderId={id} />;
}

import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrderDetailView } from "@/src/features/merchant-dashboard/MerchantOrderDetailView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Détails de la commande | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantOrderDetailPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.orderDetail(id));

  return <MerchantOrderDetailView orderId={id} />;
}

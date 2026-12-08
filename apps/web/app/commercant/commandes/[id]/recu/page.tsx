import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrderReceiptView } from "@/src/features/merchant-dashboard/MerchantOrderReceiptView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Reçu de commande | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantOrderReceiptPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.orderReceipt(id));

  return <MerchantOrderReceiptView orderId={id} />;
}

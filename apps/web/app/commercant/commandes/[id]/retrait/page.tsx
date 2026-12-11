import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrderPickupView } from "@/src/features/merchant-dashboard/MerchantOrderPickupView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Valider un retrait | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** The pickup flow with this order preselected (its "Valider la remise" button). */
export default async function MerchantOrderPickupPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.orderPickup(id));

  return <MerchantOrderPickupView orderId={id} />;
}

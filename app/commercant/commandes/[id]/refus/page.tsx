import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrderRefusalView } from "@/src/features/merchant-dashboard/MerchantOrderRefusalView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Refus de commande | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantOrderRefusalPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.orderRefusal(id));

  return <MerchantOrderRefusalView orderId={id} />;
}

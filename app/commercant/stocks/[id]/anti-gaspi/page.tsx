import type { Metadata } from "next";

import { MERCHANT_STOCK_NOW } from "@/src/data/merchant-stock.mock";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantAntiGaspiView } from "@/src/features/merchant-dashboard/MerchantAntiGaspiView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Alerte dates courtes | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantAntiGaspiPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.stockAntiGaspi(id));

  return <MerchantAntiGaspiView itemId={id} now={MERCHANT_STOCK_NOW} />;
}

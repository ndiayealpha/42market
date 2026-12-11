import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { canEditStock } from "@/src/domain/merchant-stock";
import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantAntiGaspiView } from "@/src/features/merchant-dashboard/MerchantAntiGaspiView";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Alerte dates courtes | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** A write-only flow: a member without `stock:write` goes back to the (read-only) fiche. */
export default async function MerchantAntiGaspiPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.stockAntiGaspi(id));
  const { activeShop } = await resolveActiveShop();
  if (!canEditStock(activeShop)) redirect(routes.commercant.stockDetail(id));

  return <MerchantAntiGaspiView itemId={id} />;
}

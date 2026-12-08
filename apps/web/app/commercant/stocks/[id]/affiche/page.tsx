import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantPosterView } from "@/src/features/merchant-dashboard/MerchantPosterView";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Affiche vitrine | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** Printable shop-window poster of one product (A4/A5) + WhatsApp share — read-only, open to every team member. */
export default async function MerchantPosterPage({ params }: PageProps) {
  const { id } = await params;
  await verifyMerchantSession(routes.commercant.stockPoster(id));
  const { activeShop } = await resolveActiveShop();

  return <MerchantPosterView itemId={id} shop={activeShop ? { slug: activeShop.slug, name: activeShop.name } : null} />;
}

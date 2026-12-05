import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantReviewsView } from "@/src/features/reviews/MerchantReviewsView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Avis clients | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantReviewsPage() {
  await verifyMerchantSession(routes.commercant.reviews);
  return <MerchantReviewsView />;
}

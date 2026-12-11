import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantOrderPickupView } from "@/src/features/merchant-dashboard/MerchantOrderPickupView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Valider un retrait | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** "Scanner un retrait": the customer's code finds their ready order (or pick it in "Prochains retraits"). */
export default async function MerchantPickupPage() {
  await verifyMerchantSession(routes.commercant.pickup);

  return <MerchantOrderPickupView />;
}

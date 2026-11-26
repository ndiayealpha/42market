import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantProfileView } from "@/src/features/merchant-profile/MerchantProfileView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Profil commerçant | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantProfilePage() {
  await verifyMerchantSession(routes.commercant.profile);

  return <MerchantProfileView />;
}

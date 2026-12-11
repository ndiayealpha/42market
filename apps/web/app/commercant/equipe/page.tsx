import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantTeamView } from "@/src/features/merchant-dashboard/MerchantTeamView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Équipe | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

export default async function MerchantTeamPage() {
  await verifyMerchantSession(routes.commercant.team);
  return <MerchantTeamView />;
}

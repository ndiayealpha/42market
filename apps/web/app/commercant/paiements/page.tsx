import type { Metadata } from "next";

import { verifyMerchantSession } from "@/src/features/auth/server";
import { MerchantPayoutsView } from "@/src/features/merchant-payouts/MerchantPayoutsView";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Paiements | Espace Commerçant 42 Markets",
  robots: { index: false, follow: false },
};

/** `?stripe=retour`: back from Stripe's onboarding — the view re-reads the account (never assumes it's done). */
export default async function MerchantPayoutsPage({ searchParams }: { searchParams: Promise<{ stripe?: string }> }) {
  await verifyMerchantSession(routes.commercant.payouts);
  const { stripe } = await searchParams;
  return <MerchantPayoutsView returnedFromStripe={stripe === "retour"} linkError={stripe === "erreur"} />;
}

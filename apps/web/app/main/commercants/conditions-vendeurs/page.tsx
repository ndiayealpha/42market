import type { Metadata } from "next";

import { SellerTermsContent } from "@/src/features/legal/content/SellerTermsContent";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Conditions générales vendeurs | 42 Markets",
  description: "Conditions générales vendeurs et charte partenaires des épiceries de proximité sur 42 Markets.",
  alternates: { canonical: routes.main.sellerTerms },
};

export default function SellerTermsPage() {
  return <SellerTermsContent />;
}

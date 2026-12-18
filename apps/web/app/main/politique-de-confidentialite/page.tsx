import type { Metadata } from "next";

import { PrivacyPolicyContent } from "@/src/features/legal/content/PrivacyPolicyContent";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Politique de confidentialité & cookies | 42 Markets",
  description: "Données collectées, finalités, durées de conservation, vos droits RGPD et les cookies utilisés par 42 Markets.",
  alternates: { canonical: routes.main.privacyPolicy },
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyContent />;
}

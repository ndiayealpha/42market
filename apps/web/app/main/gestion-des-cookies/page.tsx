import { permanentRedirect } from "next/navigation";

import { routes } from "@/src/lib/routing/routes";

/** The cookie policy is section 8 of the privacy policy (Figma "Politique de Confidentialité & Gestion des Cookies"). */
export default function CookiePolicyPage() {
  permanentRedirect(`${routes.main.privacyPolicy}#cookies`);
}

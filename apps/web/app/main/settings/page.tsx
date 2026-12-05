import { redirect } from "next/navigation";

import { routes } from "@/src/lib/routing/routes";

/** The account settings live on the profile page (and its Informations / Sécurité sub-pages). */
export default function SettingsPage() {
  redirect(routes.main.profile);
}

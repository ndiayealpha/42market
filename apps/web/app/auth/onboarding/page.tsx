import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CheckEmailPage } from "@/src/features/auth";
import { getCurrentUser } from "@/src/features/auth/server";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = { title: "Vérifiez votre adresse e-mail" };

/** Right after signup: the account must be activated from the e-mail before the first login. */
export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(routes.main.home);
  }

  return <CheckEmailPage />;
}

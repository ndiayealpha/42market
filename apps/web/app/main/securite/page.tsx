import type { Metadata } from "next";

import { AccountPageShell } from "@/src/features/account/AccountPageShell";
import { ChangePasswordForm } from "@/src/features/account/ChangePasswordForm";
import { PrivacyCard } from "@/src/features/account/PrivacyCard";
import { verifySession } from "@/src/features/auth/server";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = { title: "Sécurité et données" };

export default async function SecurityPage() {
  await verifySession(routes.main.security);
  return (
    <AccountPageShell title="Sécurité et données" description="Votre mot de passe, vos données personnelles et la suppression de votre compte.">
      <ChangePasswordForm />
      <PrivacyCard />
    </AccountPageShell>
  );
}

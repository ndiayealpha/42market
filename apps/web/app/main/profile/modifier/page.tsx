import type { PersonalInfoDto } from "@42markets/contracts";
import type { Metadata } from "next";

import { AccountPageShell } from "@/src/features/account/AccountPageShell";
import { PersonalInfoForm } from "@/src/features/account/PersonalInfoForm";
import { verifySession } from "@/src/features/auth/server";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = { title: "Informations personnelles" };

export default async function PersonalInfoPage() {
  await verifySession(routes.main.profileEdit);
  const response = await callBackend("/api/v1/account/personal-info");
  if (!response?.ok) throw new Error("Impossible de charger vos informations.");
  const { data }: { data: PersonalInfoDto } = await response.json();

  return (
    <AccountPageShell title="Informations personnelles" description="Votre nom apparaît sur vos commandes, au comptoir de l'épicerie.">
      <PersonalInfoForm initial={data} />
    </AccountPageShell>
  );
}

import { redirect } from "next/navigation";

import { LoginPage } from "@/src/features/auth";
import { getCurrentUser } from "@/src/features/auth/server";
import { resolveCallbackUrl } from "@/src/lib/routing/routes";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; compte?: string }>;
}) {
  const user = await getCurrentUser();
  const { callbackUrl, compte } = await searchParams;

  if (user) {
    redirect(resolveCallbackUrl(callbackUrl));
  }

  return <LoginPage notice={compte === "supprime" ? "Votre compte a été supprimé. Un e-mail de confirmation vous a été envoyé." : undefined} />;
}

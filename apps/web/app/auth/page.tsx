import { redirect } from "next/navigation";

import { LoginPage } from "@/src/features/auth";
import { authProvider } from "@/src/features/auth/api/auth-provider";
import { googleSignInErrorMessage } from "@/src/features/auth/api/google-oauth-state";
import { getCurrentUser } from "@/src/features/auth/server";
import { resolveCallbackUrl } from "@/src/lib/routing/routes";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; compte?: string; erreur?: string }>;
}) {
  const user = await getCurrentUser();
  const { callbackUrl, compte, erreur } = await searchParams;

  if (user) {
    redirect(resolveCallbackUrl(callbackUrl));
  }

  const { google } = await authProvider.oauthProviders();

  return (
    <LoginPage
      notice={compte === "supprime" ? "Votre compte a été supprimé. Un e-mail de confirmation vous a été envoyé." : undefined}
      error={googleSignInErrorMessage(erreur)}
      googleEnabled={google}
      callbackUrl={callbackUrl ? resolveCallbackUrl(callbackUrl) : undefined}
    />
  );
}

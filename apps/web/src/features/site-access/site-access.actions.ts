"use server";

import { redirect } from "next/navigation";

import { authProvider } from "@/src/features/auth/api/auth-provider";
import { clearAccessTokenCookie, clearRefreshTokenCookie, getRefreshTokenCookie } from "@/src/features/auth/api/backend-session";
import { createSession } from "@/src/features/auth/api/session";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";
import { resolveCallbackUrl } from "@/src/lib/routing/routes";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/**
 * Sign-in from the "Accès restreint" gate. Same credentials check as the
 * usual login, but only a platform admin gets a session: any other account
 * is signed straight back out (its fresh backend session revoked) and told
 * the site is reserved for now.
 */
export async function restrictedLoginAction(email: string, password: string, callbackUrl?: string): Promise<{ error: string } | void> {
  const result = await authProvider.authenticate({ email, password });
  if ("error" in result) return { error: result.error };

  if (result.user.role !== "admin") {
    const refreshToken = await getRefreshTokenCookie();
    if (refreshToken) {
      await fetch(`${BACKEND_URL}/api/v1/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      }).catch(() => undefined);
    }
    await clearRefreshTokenCookie();
    await clearAccessTokenCookie();
    return { error: "Le site est momentanément réservé à l’équipe d’administration. Ce compte n’y a pas accès pour le moment." };
  }

  await createSession(result.user);
  // redirect() throws; keep it outside any try/catch.
  redirect(resolveCallbackUrl(callbackUrl ?? "/"));
}

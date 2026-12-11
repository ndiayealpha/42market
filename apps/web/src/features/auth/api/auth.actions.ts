"use server";

import { redirect } from "next/navigation";

import { resolveCallbackUrl, routes } from "@/src/lib/routing/routes";
import { authProvider } from "./auth-provider";
import { clearAccessTokenCookie, clearRefreshTokenCookie, getRefreshTokenCookie } from "./backend-session";
import { createSession, deleteSession } from "./session";
import type { Credentials } from "../types/session.types";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/** Generic outcome either way — mirrors the backend's own no-enumeration response, see apps/api's AuthService. */
const GENERIC_RESET_MESSAGE = "Si un compte existe pour cette adresse, un e-mail a été envoyé.";

export async function loginAction(
  credentials: Credentials,
  callbackUrl?: string
): Promise<{ error: string } | void> {
  const result = await authProvider.authenticate(credentials);
  if ("error" in result) {
    return { error: result.error };
  }

  await createSession(result.user);
  // The personal space is everyone's home — a merchant reaches their shop
  // from the account menu ("Espace épicier"), same session, no second
  // account. An explicit callbackUrl (proxy bounce-back) always wins.
  const destination = callbackUrl ? resolveCallbackUrl(callbackUrl) : routes.main.home;
  // redirect() throws; keep it outside any try/catch in this file.
  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  const refreshToken = await getRefreshTokenCookie();
  if (refreshToken) {
    await fetch(`${BACKEND_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    }).catch(() => {
      // A failed revocation call must not block the user from logging out
      // locally — the session cookies are cleared below regardless, and the
      // refresh token will expire on its own even if this call never reached the server.
    });
  }

  await clearRefreshTokenCookie();
  await clearAccessTokenCookie();
  await deleteSession();
  redirect(routes.auth.login);
}

export async function forgotPasswordAction(email: string): Promise<{ message: string }> {
  await fetch(`${BACKEND_URL}/api/v1/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
    body: JSON.stringify({ email }),
    cache: "no-store",
  }).catch(() => {
    // Same reasoning as below: the response is generic either way, so a
    // network failure here is indistinguishable to the user from "sent".
  });

  // Always the same message, success or not — avoids leaking whether an
  // account exists, same as the backend's own response for this route.
  return { message: GENERIC_RESET_MESSAGE };
}

export async function resetPasswordAction(token: string, password: string): Promise<{ error?: string }> {
  const response = await fetch(`${BACKEND_URL}/api/v1/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
    body: JSON.stringify({ token, password }),
    cache: "no-store",
  });

  if (response.ok) return {};

  const json: unknown = await response.json().catch(() => null);
  const message =
    json && typeof json === "object" && "message" in json && typeof json.message === "string"
      ? json.message
      : "Impossible de contacter le serveur. Réessayez.";
  return { error: message };
}

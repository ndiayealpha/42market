"use server";

import type { ChangePasswordRequest, ChangePasswordResponse, PersonalInfoDto, UpdatePersonalInfoRequest } from "@42markets/contracts";
import { redirect } from "next/navigation";

import { clearAccessTokenCookie, clearRefreshTokenCookie, setRefreshTokenCookie } from "@/src/features/auth/api/backend-session";
import { createSession, deleteSession, getSession } from "@/src/features/auth/api/session";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { routes } from "@/src/lib/routing/routes";

/** What a form needs back: the API's French message and the fields it points at. */
export interface AccountActionError {
  error: string;
  fieldErrors: Record<string, string>;
}

const FALLBACK = "Une erreur est survenue. Réessayez dans un instant.";
const SIGNED_OUT: AccountActionError = { error: "Votre session a expiré. Reconnectez-vous.", fieldErrors: {} };

async function send<T>(path: string, method: "PATCH" | "POST" | "DELETE", body: unknown): Promise<{ data: T } | AccountActionError> {
  const response = await callBackend(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response) return SIGNED_OUT;
  const json: { data?: T; message?: string; fieldErrors?: Array<{ field: string; message: string }> } = await response.json().catch(() => ({}));
  if (response.status === 429) return { error: "Trop de tentatives. Patientez une minute avant de réessayer.", fieldErrors: {} };
  if (!response.ok || json.data === undefined) {
    return {
      error: response.status < 500 && json.message ? json.message : FALLBACK,
      fieldErrors: Object.fromEntries((json.fieldErrors ?? []).map((fieldError) => [fieldError.field, fieldError.message])),
    };
  }
  return { data: json.data };
}

/** Saves name/phone/newsletter, and refreshes the name the header shows. */
export async function updatePersonalInfoAction(input: UpdatePersonalInfoRequest): Promise<{ data: PersonalInfoDto } | AccountActionError> {
  const result = await send<PersonalInfoDto>("/api/v1/account/personal-info", "PATCH", input);
  if ("data" in result) {
    const session = await getSession();
    if (session) await createSession({ ...session, name: `${result.data.firstName} ${result.data.lastName}`.trim() });
  }
  return result;
}

/**
 * apps/api signs every session out and hands this one a fresh refresh token:
 * swapping the cookie keeps the person signed in here (and only here).
 */
export async function changePasswordAction(input: ChangePasswordRequest): Promise<{ ok: true } | AccountActionError> {
  const result = await send<ChangePasswordResponse>("/api/v1/account/password", "POST", input);
  if (!("data" in result)) return result;
  await setRefreshTokenCookie(result.data.refreshToken);
  // The cached access token still works until it expires, but the next mint must use the new refresh token.
  await clearAccessTokenCookie();
  return { ok: true };
}

/** RGPD erasure — on success the session is gone: the person lands on the login page, with a confirmation. */
export async function deleteAccountAction(password: string): Promise<AccountActionError | void> {
  const result = await send<Record<string, never>>("/api/v1/account", "DELETE", { password });
  if (!("data" in result)) return result;
  await clearRefreshTokenCookie();
  await clearAccessTokenCookie();
  await deleteSession();
  // redirect() throws; keep it outside any try/catch.
  redirect(`${routes.auth.login}?compte=supprime`);
}

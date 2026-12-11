"use server";

import { redirect } from "next/navigation";

import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { routes } from "@/src/lib/routing/routes";

import { rememberActiveShop } from "./server";

/** Joins the shop with the signed-in account, then opens its back-office. */
export async function acceptInvitationAction(token: string): Promise<{ error: string } | void> {
  const response = await callBackend(`/api/v1/invitations/${encodeURIComponent(token)}/accept`, { method: "POST" });
  if (!response) return { error: "Votre session a expiré. Reconnectez-vous." };
  const json: { data?: { shopId: string }; message?: string } = await response.json().catch(() => ({}));
  if (!response.ok || !json.data) return { error: json.message ?? "L'invitation n'a pas pu être acceptée. Réessayez." };
  await rememberActiveShop(json.data.shopId);
  redirect(routes.commercant.root);
}

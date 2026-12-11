import { cookies } from "next/headers";
import { cache } from "react";

import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import type { MyShop } from "./my-shops.types";

/**
 * Remembers which shop the user is managing — a UI preference only. It is
 * NEVER a proof of access: every back-office call goes to
 * `/api/v1/merchant/shops/:shopId/...`, where apps/api checks the
 * `shop_members` row itself (a forged cookie just yields a 404).
 */
export const ACTIVE_SHOP_COOKIE = "42m_active_shop";

/** The signed-in user's shops (`GET /api/v1/me/shops`). Empty when signed out or not a merchant. Memoized per request. */
export const getMyShops = cache(async (): Promise<MyShop[]> => {
  const response = await callBackend("/api/v1/me/shops");
  if (!response || !response.ok) return [];
  const json: { data: { shops: MyShop[] } } = await response.json();
  return json.data.shops;
});

/** The remembered shop if the user still belongs to it, else their first one. */
export function pickActiveShop(shops: MyShop[], rememberedId: string | undefined): MyShop | null {
  return shops.find((shop) => shop.id === rememberedId) ?? shops[0] ?? null;
}

export async function getActiveShopId(): Promise<string | undefined> {
  return (await cookies()).get(ACTIVE_SHOP_COOKIE)?.value;
}

export async function rememberActiveShop(shopId: string): Promise<void> {
  (await cookies()).set(ACTIVE_SHOP_COOKIE, shopId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

/** Resolves the shop the back-office should act on — `null` when the user has none. */
export async function resolveActiveShop(): Promise<{ shops: MyShop[]; activeShop: MyShop | null }> {
  const shops = await getMyShops();
  return { shops, activeShop: pickActiveShop(shops, await getActiveShopId()) };
}

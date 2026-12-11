"use server";

import { redirect } from "next/navigation";

import { routes } from "@/src/lib/routing/routes";
import { getMyShops, rememberActiveShop } from "./server";

/**
 * Switches the shop the back-office manages — no re-authentication, same
 * session. Only a shop the user really belongs to can be remembered (the
 * API would refuse any other one anyway).
 */
export async function switchActiveShopAction(shopId: string): Promise<{ error: string } | void> {
  const shops = await getMyShops();
  if (!shops.some((shop) => shop.id === shopId)) {
    return { error: "Vous ne gérez pas cette épicerie." };
  }
  await rememberActiveShop(shopId);
  redirect(routes.commercant.root);
}

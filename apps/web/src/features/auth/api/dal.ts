import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import { buildLoginUrl, routes } from "@/src/lib/routing/routes";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import type { MyShop } from "@/src/features/merchant-space/my-shops.types";

import { getSession } from "./session";
import type { SessionUser } from "../types/session.types";

/**
 * Data Access Layer: the one place that reads the session. Memoized per
 * request with React's `cache`, so calling it from a layout and again
 * from a page costs a single cookie read/verify.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  return getSession();
});

/**
 * Use in protected Server Components. Redirects to the login page with
 * a `callbackUrl` when there is no valid session; otherwise returns the
 * user. Do the same close to any other sensitive data source — a proxy
 * check alone is not sufficient (see `proxy.ts`).
 */
export async function verifySession(callbackUrl: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(buildLoginUrl(callbackUrl));
  }
  return user;
}

/**
 * Same as `verifySession`, plus what every `/commercant` page needs: the
 * user must belong to at least one shop (`shop_members`, not a global
 * role — one account holds both the personal and the merchant space). A
 * signed-in user with no shop is sent to "Ouvrir ma boutique" rather than
 * to the login page. Returns the shop the back-office acts on.
 */
export async function verifyMerchantSession(callbackUrl: string): Promise<{ user: SessionUser; shops: MyShop[]; activeShop: MyShop }> {
  const user = await verifySession(callbackUrl);
  const { shops, activeShop } = await resolveActiveShop();
  if (!activeShop) {
    redirect(routes.main.merchantOnboarding);
  }
  return { user, shops, activeShop };
}

/**
 * Platform team only. A non-admin gets a 404, not a redirect: the admin area
 * doesn't advertise itself. apps/api re-checks the role (from the database)
 * on every call, so a stale session role can't do anything.
 */
export async function verifyAdminSession(callbackUrl: string): Promise<SessionUser> {
  const user = await verifySession(callbackUrl);
  if (user.role !== "admin") notFound();
  return user;
}

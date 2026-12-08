import { NextResponse } from "next/server";

import { getCurrentUser } from "@/src/features/auth/server";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { routes } from "@/src/lib/routing/routes";

export const dynamic = "force-dynamic";

/**
 * Stripe's onboarding `refresh_url`: an Account Link is single-use and
 * expires, so Stripe sends the merchant here to get a fresh one. The shop
 * is resolved server-side and apps/api re-checks the membership (owner only).
 */
export async function GET(request: Request) {
  const back = (outcome: string) => NextResponse.redirect(new URL(`${routes.commercant.payouts}?stripe=${outcome}`, request.url));
  if (!(await getCurrentUser())) return NextResponse.redirect(new URL(routes.commercant.payouts, request.url));
  const { activeShop } = await resolveActiveShop();
  if (!activeShop) return back("erreur");

  const response = await callBackend(`/api/v1/merchant/shops/${encodeURIComponent(activeShop.id)}/payouts/onboarding-link`, { method: "POST" });
  const json: { data?: { url?: string } } | null = response && response.ok ? await response.json().catch(() => null) : null;
  const url = json?.data?.url;
  return url ? NextResponse.redirect(url) : back("erreur");
}

import type { Metadata } from "next";

import { redirect } from "next/navigation";

import type { StoreDetailWithContact } from "@/src/domain/store-detail";
import { verifySession } from "@/src/features/auth/server";
import { CheckoutView } from "@/src/features/checkout/CheckoutView";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { routes } from "@/src/lib/routing/routes";
import { shopsApi } from "@/src/services/shops.api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Retrait Express en Épicerie | 42 Markets",
  robots: { index: false, follow: false },
};

/**
 * Page K. Protected (same `verifySession` idiom as
 * `app/main/epiceries/[slug]/rayons/page.tsx`), `noindex`, dynamic.
 *
 * The pickup shop is the one the user's cart is filled from — read from
 * the persisted cart (`GET /api/v1/cart`) and the shops API, never a
 * hard-coded store. No cart shop, or a shop without its contact details
 * yet → back to the cart. `CheckoutView` still guards the empty-cart case
 * client-side (the client store can be ahead of the last sync).
 */
export default async function CheckoutPage() {
  await verifySession(routes.main.checkout);

  // Server-side direct call (not the account-settings repository, which is
  // client-only — a relative `fetch` doesn't resolve from a Server
  // Component, see order-tracking.repository.ts's own comment on this).
  const [settingsResponse, cartResponse, paymentsResponse] = await Promise.all([
    callBackend("/api/v1/account/settings"),
    callBackend("/api/v1/cart"),
    callBackend("/api/v1/payments/config"),
  ]);
  // Card payment is off (option greyed out) unless the API says its provider is configured.
  const payments: { cardPaymentEnabled?: boolean } | null = paymentsResponse && paymentsResponse.ok ? (await paymentsResponse.json()).data : null;
  const settings: { isPhoneVerified?: boolean } | null = settingsResponse && settingsResponse.ok ? (await settingsResponse.json()).data : null;
  const cart: { storeSlug: string | null } | null = cartResponse && cartResponse.ok ? (await cartResponse.json()).data : null;

  const store = cart?.storeSlug ? await shopsApi.get(cart.storeSlug) : null;
  if (!store || !store.phone || !store.address) {
    redirect(routes.main.cart);
  }
  const now = new Date();

  return <CheckoutView now={now} store={store as StoreDetailWithContact} isPhoneVerified={settings?.isPhoneVerified ?? false} cardPaymentEnabled={payments?.cardPaymentEnabled ?? false} />;
}

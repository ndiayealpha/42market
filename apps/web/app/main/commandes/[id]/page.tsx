import type { OrderDto } from "@42markets/contracts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrderTrackingView } from "@/src/features/order-tracking/OrderTrackingView";
import { verifySession } from "@/src/features/auth/server";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { routes } from "@/src/lib/routing/routes";
import { toFullOrder } from "@/src/services/order-mapping";

interface PageProps {
  params: Promise<{ id: string }>;
}

// Always rendered fresh — an order's status/reminder state must never be
// served from a cache. Next's page-level Metadata API has no way to set a
// `Cache-Control` response header (only `<meta>` tags), so this is the
// best-effort private-data stance for a page: `force-dynamic` alone.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Commande ${id} — 42 Markets`,
    robots: { index: false, follow: false },
  };
}

export default async function OrderTrackingPage({ params }: PageProps) {
  const { id } = await params;
  await verifySession(routes.main.orderDetail(id));

  // Ownership is enforced by the backend itself (404 for anyone but the
  // order's own creator — see apps/api's OrdersService) — nothing to
  // re-check here, `callBackend` always calls it as the current session's
  // own user, never an id supplied by the client.
  const orderPath = `/api/v1/orders/${encodeURIComponent(id)}`;
  const response = await callBackend(orderPath);
  if (!response || !response.ok) {
    notFound();
  }
  let { data }: { data: OrderDto } = await response.json();

  // Card payment not confirmed yet (typically: just back from the Stripe
  // page): the backend asks Stripe directly instead of waiting for the
  // webhook. It never trusts this page — a no-op unless Stripe says it's paid.
  if (data.status === "AWAITING_PAYMENT" && data.paymentMethod === "ONLINE") {
    const synced = await callBackend(`${orderPath}/payment/sync`, { method: "POST" });
    if (synced?.ok) ({ data } = (await synced.json()) as { data: OrderDto });
  }
  const order = await toFullOrder(data);

  return <OrderTrackingView initialOrder={order} />;
}

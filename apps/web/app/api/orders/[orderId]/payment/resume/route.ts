import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** Card order not paid yet: the still-open Stripe page (`{ checkoutUrl }`), 409 once it closed. */
export async function POST(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return proxyBackend(`/api/v1/orders/${encodeURIComponent(orderId)}/payment/resume`, { method: "POST" });
}

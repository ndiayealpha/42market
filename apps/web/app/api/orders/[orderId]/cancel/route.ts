import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** Customer cancellation — apps/api only allows it until the shop starts preparing the order. */
export async function POST(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return proxyBackend(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
}

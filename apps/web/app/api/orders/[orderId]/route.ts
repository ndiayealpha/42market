import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return proxyBackend(`/api/v1/orders/${encodeURIComponent(orderId)}`);
}

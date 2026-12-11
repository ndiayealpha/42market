import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** The signed-in customer's review of one of their (collected) orders. */
export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return proxyBackend(`/api/v1/orders/${encodeURIComponent(orderId)}/review`);
}

export async function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const body = await request.text();
  return proxyBackend(`/api/v1/orders/${encodeURIComponent(orderId)}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
}

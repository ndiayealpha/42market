import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function GET() {
  return proxyBackend("/api/v1/cart");
}

export async function PUT(request: Request) {
  const body = await request.text();
  return proxyBackend("/api/v1/cart", { method: "PUT", headers: { "Content-Type": "application/json" }, body });
}

export async function DELETE() {
  return proxyBackend("/api/v1/cart", { method: "DELETE" });
}

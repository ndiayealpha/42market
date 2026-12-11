import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** Paged history: `?cursor=&limit=` passed through. */
export async function GET(request: Request) {
  return proxyBackend(`/api/v1/orders${new URL(request.url).search}`);
}

export async function POST(request: Request) {
  const body = await request.text();
  return proxyBackend("/api/v1/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body });
}

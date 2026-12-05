import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyBackend(`/api/v1/notifications/${encodeURIComponent(id)}/read`, { method: "POST" });
}

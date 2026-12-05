import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function PUT(_request: Request, { params }: { params: Promise<{ kind: string; itemId: string }> }) {
  const { kind, itemId } = await params;
  return proxyBackend(`/api/v1/favorites/${encodeURIComponent(kind)}/${encodeURIComponent(itemId)}`, { method: "PUT" });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ kind: string; itemId: string }> }) {
  const { kind, itemId } = await params;
  return proxyBackend(`/api/v1/favorites/${encodeURIComponent(kind)}/${encodeURIComponent(itemId)}`, { method: "DELETE" });
}

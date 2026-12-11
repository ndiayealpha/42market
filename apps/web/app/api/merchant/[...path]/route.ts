import { NextResponse } from "next/server";

import { getCurrentUser } from "@/src/features/auth/server";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/**
 * `/api/merchant/<path>` → apps/api `/api/v1/merchant/shops/<activeShopId>/<path>`.
 * The browser never names a shop id itself: the active shop is resolved
 * server-side from the user's real memberships (+ the remembered choice),
 * and apps/api re-checks the membership on every call anyway.
 */
async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!(await getCurrentUser())) {
    return NextResponse.json({ success: false, message: "Authentification requise.", code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const { activeShop } = await resolveActiveShop();
  if (!activeShop) {
    return NextResponse.json({ success: false, message: "Aucune épicerie à gérer.", code: "NO_SHOP" }, { status: 404 });
  }

  const subPath = path.map(encodeURIComponent).join("/");
  const search = new URL(request.url).search;
  const hasBody = request.method !== "GET" && request.method !== "DELETE";
  const isUpload = request.headers.get("content-type")?.startsWith("multipart/form-data") ?? false;
  return proxyBackend(`/api/v1/merchant/shops/${encodeURIComponent(activeShop.id)}/${subPath}${search}`, {
    method: request.method,
    // A photo upload is re-sent as multipart (fetch sets the boundary); everything else is JSON.
    ...(hasBody ? (isUpload ? { body: await request.formData() } : { headers: { "Content-Type": "application/json" }, body: await request.text() }) : {}),
  });
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };

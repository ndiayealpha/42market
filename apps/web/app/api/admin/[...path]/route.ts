import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { PLATFORM_RULES_TAG } from "@/src/lib/platform-rules.server";

/**
 * `/api/admin/<path>` → apps/api `/api/v1/admin/<path>`, as the signed-in
 * user — apps/api's AdminGuard decides (404 for anyone but the team).
 * Non-JSON answers (the Kbis file) are streamed through untouched.
 */
async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const search = new URL(request.url).search;
  const hasBody = request.method === "POST" || request.method === "PATCH" || request.method === "PUT";
  const isUpload = request.headers.get("content-type")?.startsWith("multipart/form-data") ?? false;
  const response = await callBackend(`/api/v1/admin/${path.map(encodeURIComponent).join("/")}${search}`, {
    method: request.method,
    // An image upload is re-sent as multipart (fetch sets the boundary); everything else is JSON.
    ...(hasBody ? (isUpload ? { body: await request.formData() } : { headers: { "Content-Type": "application/json" }, body: await request.text() }) : {}),
  });
  if (!response) return NextResponse.json({ success: false, message: "Authentification requise.", code: "UNAUTHENTICATED" }, { status: 401 });

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const headers = new Headers({ "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    const disposition = response.headers.get("content-disposition");
    if (disposition) headers.set("Content-Disposition", disposition);
    return new Response(response.body, { status: response.status, headers });
  }
  // New order rules: every page shows (and the checkout builds slots from) them right away.
  if (response.ok && request.method === "PUT" && path.join("/") === "platform/rules") revalidateTag(PLATFORM_RULES_TAG, { expire: 0 });
  return NextResponse.json(await response.json(), { status: response.status });
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST, forward as PUT };

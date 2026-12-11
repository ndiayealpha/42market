import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** The Kbis of "Ouvrir ma boutique" — multipart, re-sent as is to apps/api (stored privately). */
export async function POST(request: Request) {
  return proxyBackend("/api/v1/uploads/kbis", { method: "POST", body: await request.formData() });
}

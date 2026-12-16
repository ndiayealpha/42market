import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** Authenticated — the application form's live SIRET check (apps/api asks the national company register, Sirene). */
export async function GET(_request: Request, { params }: { params: Promise<{ siret: string }> }) {
  const { siret } = await params;
  return proxyBackend(`/api/v1/merchant-applications/siret/${encodeURIComponent(siret)}`);
}

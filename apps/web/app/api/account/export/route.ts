import { NextResponse } from "next/server";

import { callBackend } from "@/src/lib/backend/authenticated-fetch";

/** RGPD data export — the API's JSON, served as a download. */
export async function GET() {
  const response = await callBackend("/api/v1/account/export");
  if (!response) return NextResponse.json({ success: false, message: "Authentification requise." }, { status: 401 });
  if (!response.ok) return NextResponse.json(await response.json().catch(() => ({})), { status: response.status });

  const { data }: { data: unknown } = await response.json();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="42markets-mes-donnees-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

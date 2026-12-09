import { NextResponse } from "next/server";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/** Same role as `proxyBackend` (authenticated-fetch.ts), for endpoints that need no session — proxies status and JSON body verbatim. Route handlers only. */
export async function proxyPublicBackend(path: string, init?: RequestInit): Promise<NextResponse> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1${path}`, { ...init, headers: { ...init?.headers, ...(await clientIpHeaders()) }, cache: "no-store" });
    const json: unknown = await response.json().catch(() => ({ success: false, message: "Réponse invalide.", code: "INVALID_RESPONSE" }));
    return NextResponse.json(json, { status: response.status });
  } catch {
    return NextResponse.json({ success: false, message: "Service indisponible.", code: "BACKEND_UNAVAILABLE" }, { status: 502 });
  }
}

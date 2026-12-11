import { headers } from "next/headers";

import { clientIpHeaderFrom } from "@/src/lib/backend/client-ip-header";

/**
 * The customer's IP to forward to apps/api, read from the current request
 * (see client-ip-header.ts). Empty outside a request (build, background
 * work) or when there's no such header (dev).
 */
export async function clientIpHeaders(): Promise<Record<string, string>> {
  try {
    return clientIpHeaderFrom((await headers()).get("x-forwarded-for"));
  } catch {
    return {};
  }
}

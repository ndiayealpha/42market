import { NextResponse } from "next/server";

import { authProvider } from "@/src/features/auth/api/auth-provider";

/**
 * Thin server-side proxy to the real backend — same pattern as
 * app/api/orders/[orderId]/receipt/route.ts. Needed because, unlike login
 * (a Server Action, see auth.actions.ts), signup is invoked directly from
 * the browser (`useSignupMutation` → `auth.api.ts`, a Client Component
 * chain): calling `authProvider.register` (server-only — reads BACKEND_URL)
 * straight from there would both leak nothing useful to the client bundler
 * (`BACKEND_URL` has no NEXT_PUBLIC_ prefix) and, worse, pull `next/headers`
 * into client code via auth-provider.ts's sibling `authenticate()`.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const { firstName, lastName, email, password } = (body ?? {}) as Record<string, unknown>;

  if (
    typeof firstName !== "string" ||
    typeof lastName !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return NextResponse.json({ error: "INVALID_BODY", message: "Requête invalide." }, { status: 400 });
  }

  const result = await authProvider.register({ firstName, lastName, email, password });

  if ("error" in result) {
    return NextResponse.json({ error: result.error, message: result.message }, { status: 409 });
  }
  return NextResponse.json({ user: result.user, emailVerified: result.emailVerified }, { status: 201 });
}

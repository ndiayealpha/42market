import { cookies } from "next/headers";

import { sign, verify } from "./crypto";
import type { SessionUser } from "../types/session.types";

export const SESSION_COOKIE = "42m_session";
/** Same span as the backend refresh token (30 days), and renewed with it on every visit (proxy.ts): an active customer is never logged out. */
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

/** The web app's signing secret (session cookie, Google sign-in state cookie). */
export function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production.");
  }
  // Development-only fallback so `next dev` works without extra setup.
  return "dev-only-insecure-secret-do-not-use-in-production";
}

interface SessionPayload extends SessionUser {
  expiresAt: number;
}

/** The signed `42m_session` cookie for `user`, valid 30 days from now — no `next/headers`, so proxy.ts can set it on its own response. */
export function buildSessionCookie(user: SessionUser) {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload: SessionPayload = { id: user.id, name: user.name, email: user.email, role: user.role, expiresAt };
  return {
    name: SESSION_COOKIE,
    value: sign(JSON.stringify(payload), getSecret()),
    options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires: new Date(expiresAt) },
  };
}

export async function createSession(user: SessionUser): Promise<void> {
  const cookie = buildSessionCookie(user);
  const store = await cookies();
  store.set(cookie.name, cookie.value, cookie.options);
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const json = verify(token, getSecret());
  if (!json) return null;

  try {
    const payload = JSON.parse(json) as SessionPayload;
    if (payload.expiresAt < Date.now()) return null;
    return { id: payload.id, name: payload.name, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

export async function deleteSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { sign, verify } from "./crypto";

/**
 * Google sign-in, browser side of the flow: the values Google must echo back
 * (state, nonce) and the PKCE verifier live in one signed, httpOnly cookie
 * scoped to the OAuth routes, for 10 minutes. Pure (secret and clock passed
 * in) so it is unit-testable without a request.
 */
export const GOOGLE_OAUTH_COOKIE = "42m_oauth";
export const GOOGLE_OAUTH_COOKIE_PATH = "/api/auth/oauth";
export const GOOGLE_OAUTH_TTL_SECONDS = 10 * 60;

export function googleOAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Google sends the browser back with a top-level GET: Lax cookies go along.
    sameSite: "lax" as const,
    path: GOOGLE_OAUTH_COOKIE_PATH,
    maxAge: GOOGLE_OAUTH_TTL_SECONDS,
  };
}

interface PendingGoogleSignIn {
  state: string;
  nonce: string;
  codeVerifier: string;
  /** Already validated same-site path (see resolveCallbackUrl). */
  callbackUrl: string;
  expiresAt: number;
}

const random = () => randomBytes(32).toString("base64url");

export function createGoogleOAuthState(callbackUrl: string, secret: string, now = Date.now()) {
  const pending: PendingGoogleSignIn = {
    state: random(),
    nonce: random(),
    codeVerifier: random(),
    callbackUrl,
    expiresAt: now + GOOGLE_OAUTH_TTL_SECONDS * 1000,
  };
  return {
    cookieValue: sign(JSON.stringify(pending), secret),
    authorize: {
      state: pending.state,
      nonce: pending.nonce,
      codeChallenge: createHash("sha256").update(pending.codeVerifier).digest("base64url"),
    },
  };
}

/** The pending sign-in, only if the cookie is ours, unexpired and its state matches what Google sent back. */
export function readGoogleOAuthState(
  cookieValue: string | undefined,
  returnedState: string | null,
  secret: string,
  now = Date.now()
): Omit<PendingGoogleSignIn, "state" | "expiresAt"> | null {
  if (!cookieValue || !returnedState) return null;
  const json = verify(cookieValue, secret);
  if (!json) return null;

  let pending: PendingGoogleSignIn;
  try {
    pending = JSON.parse(json) as PendingGoogleSignIn;
  } catch {
    return null;
  }
  if (typeof pending.expiresAt !== "number" || pending.expiresAt < now) return null;

  const expected = Buffer.from(String(pending.state));
  const actual = Buffer.from(returnedState);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  return { nonce: pending.nonce, codeVerifier: pending.codeVerifier, callbackUrl: pending.callbackUrl };
}

/** Error codes the login page knows how to explain (`/auth?erreur=…`). */
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  GOOGLE_CANCELLED: "Connexion avec Google annulée.",
  GOOGLE_UNAVAILABLE: "La connexion avec Google n'est pas disponible pour le moment.",
  GOOGLE_DISABLED: "La connexion avec Google n'est pas disponible pour le moment.",
  GOOGLE_STATE_INVALID: "La connexion avec Google a expiré. Réessayez.",
  GOOGLE_EMAIL_NOT_VERIFIED: "Votre adresse Google n'est pas vérifiée. Vérifiez-la chez Google, ou créez un compte avec votre e-mail.",
  GOOGLE_ACCOUNT_MISMATCH: "Ce compte 42 Markets est déjà lié à un autre compte Google.",
  ACCOUNT_DISABLED: "Ce compte a été désactivé.",
};
const GOOGLE_ERROR_FALLBACK = "La connexion avec Google a échoué. Réessayez.";

export function googleSignInErrorMessage(code: string | undefined | null): string | undefined {
  if (!code) return undefined;
  return GOOGLE_ERROR_MESSAGES[code] ?? GOOGLE_ERROR_FALLBACK;
}

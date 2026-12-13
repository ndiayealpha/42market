import { Injectable, Logger } from "@nestjs/common";

import { type GoogleIdentityClaims, type GoogleJwk, GoogleIdTokenError, verifyGoogleIdToken } from "./google-id-token.js";

const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const JWKS_ENDPOINT = "https://www.googleapis.com/oauth2/v3/certs";
const JWKS_TTL_MS = 60 * 60 * 1000;
const HTTP_TIMEOUT_MS = 10_000;

/** The Google exchange failed — a bad/expired/replayed code, or Google unreachable. Never carries Google's raw answer to the client. */
export class GoogleExchangeError extends Error {}

/** Where Google sends the browser back: the web app's route handler, which then calls this API. */
export function googleRedirectUri(): string {
  const frontend = (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${frontend}/api/auth/oauth/google/callback`;
}

/**
 * Google sign-in (OpenID Connect, authorization code flow with PKCE).
 * Enabled only when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set; the
 * secret never leaves the API. Tests replace this provider with a fake.
 */
@Injectable()
export class GoogleOAuthClient {
  private readonly logger = new Logger(GoogleOAuthClient.name);
  private jwks: { keys: GoogleJwk[]; fetchedAt: number } | null = null;

  private get clientId(): string {
    return process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  }

  private get clientSecret(): string {
    return process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  }

  isConfigured(): boolean {
    return this.clientId.length > 0 && this.clientSecret.length > 0;
  }

  authorizationUrl(input: { state: string; nonce: string; codeChallenge: string }): string {
    const url = new URL(AUTHORIZATION_ENDPOINT);
    url.search = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: googleRedirectUri(),
      response_type: "code",
      scope: "openid email profile",
      state: input.state,
      nonce: input.nonce,
      code_challenge: input.codeChallenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    return url.toString();
  }

  /** Exchanges the one-time code for an id_token and returns its verified claims. */
  async exchangeCode(input: { code: string; codeVerifier: string; nonce: string }): Promise<GoogleIdentityClaims> {
    const response = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: input.code,
        code_verifier: input.codeVerifier,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: googleRedirectUri(),
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    }).catch((error: unknown) => {
      throw new GoogleExchangeError(`token endpoint unreachable: ${(error as Error).message}`);
    });

    const body = (await response.json().catch(() => null)) as { id_token?: unknown; error?: unknown } | null;
    if (!response.ok || typeof body?.id_token !== "string") {
      // `error` is an OAuth error code ("invalid_grant"…), safe to log; never the body itself.
      throw new GoogleExchangeError(`token exchange failed (${response.status} ${String(body?.error ?? "")})`);
    }

    try {
      return verifyGoogleIdToken(body.id_token, { clientId: this.clientId, nonce: input.nonce, keys: await this.signingKeys(false) });
    } catch (error) {
      // Google rotates its keys: one forced refresh when the kid is unknown.
      if (error instanceof GoogleIdTokenError && error.message === "unknown signing key") {
        return verifyGoogleIdToken(body.id_token, { clientId: this.clientId, nonce: input.nonce, keys: await this.signingKeys(true) });
      }
      throw error;
    }
  }

  private async signingKeys(forceRefresh: boolean): Promise<GoogleJwk[]> {
    if (!forceRefresh && this.jwks && Date.now() - this.jwks.fetchedAt < JWKS_TTL_MS) return this.jwks.keys;
    const response = await fetch(JWKS_ENDPOINT, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) }).catch((error: unknown) => {
      throw new GoogleExchangeError(`JWKS unreachable: ${(error as Error).message}`);
    });
    const body = (await response.json().catch(() => null)) as { keys?: unknown } | null;
    if (!response.ok || !Array.isArray(body?.keys)) throw new GoogleExchangeError(`JWKS fetch failed (${response.status})`);
    this.jwks = { keys: body.keys as GoogleJwk[], fetchedAt: Date.now() };
    this.logger.debug(`Google JWKS refreshed (${this.jwks.keys.length} keys)`);
    return this.jwks.keys;
  }
}

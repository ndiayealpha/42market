import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { sign } from "./crypto";
import { createGoogleOAuthState, googleSignInErrorMessage, readGoogleOAuthState } from "./google-oauth-state";

const SECRET = "test-secret";
const NOW = 1_800_000_000_000;

function stateOf(cookieValue: string): string {
  return JSON.parse(Buffer.from(cookieValue.split(".")[0] ?? "", "base64url").toString("utf8")).state;
}

describe("Google sign-in state cookie", () => {
  it("round-trips nonce, verifier and destination when the state matches", () => {
    const { cookieValue, authorize } = createGoogleOAuthState("/main/panier", SECRET, NOW);
    const pending = readGoogleOAuthState(cookieValue, authorize.state, SECRET, NOW + 1000);
    expect(pending).toEqual({ nonce: authorize.nonce, codeVerifier: expect.any(String), callbackUrl: "/main/panier" });
    // S256: the challenge sent to Google is the hash of the verifier we keep.
    expect(createHash("sha256").update(pending?.codeVerifier ?? "").digest("base64url")).toBe(authorize.codeChallenge);
  });

  it("generates fresh 43-char base64url values every time", () => {
    const a = createGoogleOAuthState("/", SECRET, NOW).authorize;
    const b = createGoogleOAuthState("/", SECRET, NOW).authorize;
    expect(a.state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.state).not.toBe(b.state);
    expect(a.nonce).not.toBe(b.nonce);
  });

  it("rejects a mismatched state, a missing cookie, another secret, a forged or expired cookie", () => {
    const { cookieValue } = createGoogleOAuthState("/", SECRET, NOW);
    const state = stateOf(cookieValue);
    expect(readGoogleOAuthState(cookieValue, "x".repeat(43), SECRET, NOW)).toBeNull();
    expect(readGoogleOAuthState(undefined, state, SECRET, NOW)).toBeNull();
    expect(readGoogleOAuthState(cookieValue, null, SECRET, NOW)).toBeNull();
    expect(readGoogleOAuthState(cookieValue, state, "other-secret", NOW)).toBeNull();
    expect(readGoogleOAuthState(`${cookieValue}x`, state, SECRET, NOW)).toBeNull();
    expect(readGoogleOAuthState(cookieValue, state, SECRET, NOW + 11 * 60 * 1000)).toBeNull();
    expect(readGoogleOAuthState(sign("not json", SECRET), state, SECRET, NOW)).toBeNull();
  });

  it("explains known error codes and falls back for the rest", () => {
    expect(googleSignInErrorMessage("GOOGLE_CANCELLED")).toBe("Connexion avec Google annulée.");
    expect(googleSignInErrorMessage("SOMETHING_ELSE")).toBe("La connexion avec Google a échoué. Réessayez.");
    expect(googleSignInErrorMessage(undefined)).toBeUndefined();
  });
});

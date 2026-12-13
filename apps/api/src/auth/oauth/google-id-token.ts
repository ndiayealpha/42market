import { createPublicKey, verify as verifySignature, type JsonWebKey } from "node:crypto";

/** What we keep from a verified Google id_token. */
export interface GoogleIdentityClaims {
  /** Google's stable account id. */
  sub: string;
  email: string;
  emailVerified: boolean;
  givenName: string;
  familyName: string;
}

export interface GoogleJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
}

const GOOGLE_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);
/** Clock skew tolerated on `exp`/`iat`, in seconds. */
const CLOCK_SKEW_SECONDS = 60;

export class GoogleIdTokenError extends Error {}

function decodeSegment(segment: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
  if (!parsed || typeof parsed !== "object") throw new GoogleIdTokenError("malformed segment");
  return parsed as Record<string, unknown>;
}

/**
 * Verifies a Google id_token (RS256 JWT): signature against Google's JWKS,
 * issuer, audience, expiry and the nonce we sent. Pure — the keys and the
 * clock are passed in, so it is unit-testable without the network.
 */
export function verifyGoogleIdToken(
  idToken: string,
  options: { clientId: string; nonce: string; keys: GoogleJwk[]; nowSeconds?: number }
): GoogleIdentityClaims {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new GoogleIdTokenError("not a JWT");
  const [headerSegment, payloadSegment, signatureSegment] = parts as [string, string, string];

  const header = decodeSegment(headerSegment);
  if (header.alg !== "RS256") throw new GoogleIdTokenError("unexpected alg");
  const jwk = options.keys.find((key) => key.kid === header.kid);
  if (!jwk) throw new GoogleIdTokenError("unknown signing key");

  const signedData = Buffer.from(`${headerSegment}.${payloadSegment}`);
  const signature = Buffer.from(signatureSegment, "base64url");
  const key = createPublicKey({ key: jwk, format: "jwk" });
  if (!verifySignature("RSA-SHA256", signedData, key, signature)) throw new GoogleIdTokenError("bad signature");

  const claims = decodeSegment(payloadSegment);
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);

  if (typeof claims.iss !== "string" || !GOOGLE_ISSUERS.has(claims.iss)) throw new GoogleIdTokenError("bad issuer");
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(options.clientId)) throw new GoogleIdTokenError("bad audience");
  if (typeof claims.exp !== "number" || claims.exp + CLOCK_SKEW_SECONDS < now) throw new GoogleIdTokenError("expired");
  if (typeof claims.iat === "number" && claims.iat - CLOCK_SKEW_SECONDS > now) throw new GoogleIdTokenError("issued in the future");
  if (claims.nonce !== options.nonce) throw new GoogleIdTokenError("nonce mismatch");
  if (typeof claims.sub !== "string" || claims.sub.length === 0) throw new GoogleIdTokenError("missing sub");
  if (typeof claims.email !== "string" || claims.email.length === 0) throw new GoogleIdTokenError("missing email");

  return {
    sub: claims.sub,
    email: claims.email.trim().toLowerCase(),
    // Google sends a boolean today; older tokens carried the string "true".
    emailVerified: claims.email_verified === true || claims.email_verified === "true",
    givenName: typeof claims.given_name === "string" ? claims.given_name.trim() : "",
    familyName: typeof claims.family_name === "string" ? claims.family_name.trim() : "",
  };
}

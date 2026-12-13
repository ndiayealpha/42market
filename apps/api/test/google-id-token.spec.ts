import { generateKeyPairSync, sign } from "node:crypto";

import { type GoogleJwk, GoogleIdTokenError, verifyGoogleIdToken } from "../src/auth/oauth/google-id-token.js";

const CLIENT_ID = "client-123.apps.googleusercontent.com";
const NONCE = "n".repeat(43);
const NOW = 1_800_000_000;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const KEYS: GoogleJwk[] = [{ ...(publicKey.export({ format: "jwk" }) as GoogleJwk), kid: "k1", alg: "RS256" }];

function jwt(claims: Record<string, unknown>, options: { kid?: string; alg?: string; key?: typeof privateKey } = {}): string {
  const header = Buffer.from(JSON.stringify({ alg: options.alg ?? "RS256", kid: options.kid ?? "k1", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), options.key ?? privateKey).toString("base64url");
  return `${header}.${payload}.${signature}`;
}

const valid = {
  iss: "https://accounts.google.com",
  aud: CLIENT_ID,
  sub: "1234567890",
  email: "Awa.Diop@Gmail.com",
  email_verified: true,
  given_name: "Awa",
  family_name: "Diop",
  nonce: NONCE,
  iat: NOW - 10,
  exp: NOW + 3600,
};

const verify = (token: string) => verifyGoogleIdToken(token, { clientId: CLIENT_ID, nonce: NONCE, keys: KEYS, nowSeconds: NOW });

describe("verifyGoogleIdToken", () => {
  it("returns the claims of a valid token, e-mail lower-cased", () => {
    expect(verify(jwt(valid))).toEqual({ sub: "1234567890", email: "awa.diop@gmail.com", emailVerified: true, givenName: "Awa", familyName: "Diop" });
  });

  it("accepts the legacy string email_verified and missing names", () => {
    const claims = verify(jwt({ ...valid, email_verified: "true", given_name: undefined, family_name: undefined }));
    expect(claims).toMatchObject({ emailVerified: true, givenName: "", familyName: "" });
  });

  it("reports an unverified e-mail as such", () => {
    expect(verify(jwt({ ...valid, email_verified: false })).emailVerified).toBe(false);
  });

  it.each([
    ["a token signed by another key", () => jwt(valid, { key: other.privateKey })],
    ["an unknown kid", () => jwt(valid, { kid: "nope" })],
    ["a non-RS256 alg", () => jwt(valid, { alg: "HS256" })],
    ["another issuer", () => jwt({ ...valid, iss: "https://evil.example" })],
    ["another audience", () => jwt({ ...valid, aud: "someone-else" })],
    ["an expired token", () => jwt({ ...valid, exp: NOW - 120 })],
    ["a token issued in the future", () => jwt({ ...valid, iat: NOW + 600 })],
    ["a nonce mismatch", () => jwt({ ...valid, nonce: "x".repeat(43) })],
    ["no subject", () => jwt({ ...valid, sub: "" })],
    ["no e-mail", () => jwt({ ...valid, email: undefined })],
  ])("rejects %s", (_label, build) => {
    expect(() => verify(build())).toThrow(GoogleIdTokenError);
  });

  it("rejects a tampered payload", () => {
    const [header, , signature] = jwt(valid).split(".");
    const forged = Buffer.from(JSON.stringify({ ...valid, email: "victim@example.com" })).toString("base64url");
    expect(() => verify(`${header}.${forged}.${signature}`)).toThrow(GoogleIdTokenError);
  });

  it("rejects something that is not a JWT", () => {
    expect(() => verify("abc.def")).toThrow(GoogleIdTokenError);
  });
});

import { describe, expect, it } from "vitest";

import { sameKey, urlBase64ToUint8Array } from "./push-keys";

describe("urlBase64ToUint8Array", () => {
  it("decodes base64url without padding (VAPID public key format)", () => {
    // "-_8" in base64url = 0xfb 0xff in bytes ("+/8=" in plain base64).
    expect([...urlBase64ToUint8Array("-_8")]).toEqual([0xfb, 0xff]);
    expect([...urlBase64ToUint8Array("AQID")]).toEqual([1, 2, 3]);
  });

  it("decodes a 65-byte uncompressed P-256 key", () => {
    const key = `B${"A".repeat(86)}`; // 87 chars = 65 bytes
    expect(urlBase64ToUint8Array(key)).toHaveLength(65);
  });
});

describe("sameKey", () => {
  it("compares an existing subscription's key with the server's", () => {
    const key = new Uint8Array([1, 2, 3]);
    expect(sameKey(new Uint8Array([1, 2, 3]).buffer, key)).toBe(true);
    expect(sameKey(new Uint8Array([1, 2, 4]).buffer, key)).toBe(false);
    expect(sameKey(null, key)).toBe(false);
  });
});

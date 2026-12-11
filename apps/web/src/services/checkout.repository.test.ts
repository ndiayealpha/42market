import { afterEach, describe, expect, it, vi } from "vitest";

import { checkoutRepository } from "./checkout.repository";

const input = {
  storeSlug: "shop",
  storeName: "Shop",
  lines: [],
  slot: { kind: "express" as const, id: "slot-express", readyInMinutes: 15, lockedAfterMinutes: 30, status: "selected" as const },
  paymentMethod: "onsite" as const,
};

function mockResponse(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
}

afterEach(() => vi.unstubAllGlobals());

describe("checkoutRepository.placeOrder", () => {
  it("shows the API's own reason instead of a fake « paiement refusé »", async () => {
    mockResponse(409, { code: "INSUFFICIENT_STOCK", message: "Stock insuffisant pour « Mangue »." });
    expect(await checkoutRepository.placeOrder(input)).toEqual({ ok: false, error: { kind: "rejected", message: "Stock insuffisant pour « Mangue »." } });
  });

  it("keeps the empty-cart case and falls back when the API says nothing", async () => {
    mockResponse(400, { code: "EMPTY_CART", message: "Le panier est vide." });
    expect(await checkoutRepository.placeOrder(input)).toEqual({ ok: false, error: { kind: "empty-cart" } });
    mockResponse(502, {});
    expect(await checkoutRepository.placeOrder(input)).toEqual({ ok: false, error: { kind: "unknown" } });
  });

  it("reports a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    expect(await checkoutRepository.placeOrder(input)).toEqual({ ok: false, error: { kind: "unknown" } });
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

import { productsApi, resetSharedShopSummaries, shopDistanceMeters, shopsApi } from "./shops.api";

function respond(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

const SHOP = { slug: "a", name: "A", city: "Rennes", status: "ACTIVE", image: { url: null }, openingHours: [], services: [], coordinates: { latitude: 48.11, longitude: -1.68 }, distanceMeters: 1200, zone: null };

describe("shopDistanceMeters", () => {
  const coordinates = { latitude: 45.4497, longitude: 4.3872 };

  it("uses the API's distance from the shop's zone centre when there is one", () => {
    expect(shopDistanceMeters({ coordinates, distanceMeters: 1200 })).toBe(1200);
    expect(shopDistanceMeters({ coordinates, distanceMeters: 0 })).toBe(0);
  });

  it("without a zone (null), falls back to the distance from the default place — never a gap", () => {
    // 0.01° of latitude north of Saint-Étienne's centre ≈ 1.1 km.
    expect(shopDistanceMeters({ coordinates, distanceMeters: null })).toBeGreaterThan(1000);
    expect(shopDistanceMeters({ coordinates, distanceMeters: null })).toBeLessThan(1200);
  });
});

describe("shopsApi shared shop list", () => {
  afterEach(() => {
    resetSharedShopSummaries();
    vi.unstubAllGlobals();
  });

  it("issues ONE GET /shops for concurrent and back-to-back callers in the browser (summaries + cards)", async () => {
    vi.stubGlobal("window", {});
    const fetchMock = vi.fn(() => respond({ data: { shops: [SHOP] } }));
    vi.stubGlobal("fetch", fetchMock);

    const [summaries, again] = await Promise.all([shopsApi.listSummaries(), shopsApi.listSummaries()]);
    await shopsApi.list();

    expect(summaries).toHaveLength(1);
    expect(again).toBe(summaries);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not keep a failed request", async () => {
    vi.stubGlobal("window", {});
    const fetchMock = vi.fn().mockImplementationOnce(() => respond({}, 500)).mockImplementation(() => respond({ data: { shops: [SHOP] } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(shopsApi.listSummaries()).rejects.toThrow();
    await expect(shopsApi.listSummaries()).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shares nothing on the server (no state between requests)", async () => {
    const fetchMock = vi.fn(() => respond({ data: { shops: [SHOP] } }));
    vi.stubGlobal("fetch", fetchMock);

    await shopsApi.listSummaries();
    await shopsApi.listSummaries();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("productsApi.promotionFigures", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the given shops only, and skips the request for an empty list", async () => {
    const fetchMock = vi.fn(() => respond({ data: { promoCount: 3, maxDiscountPercent: 40 } }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await productsApi.promotionFigures([])).toEqual({ promoCount: 0, maxDiscountPercent: 0 });
    expect(fetchMock).not.toHaveBeenCalled();

    expect(await productsApi.promotionFigures(["a", "b"])).toEqual({ promoCount: 3, maxDiscountPercent: 40 });
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("/promotions/figures?shops=a%2Cb");
  });
});

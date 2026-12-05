import { afterEach, describe, expect, it, vi } from "vitest";

import { ordersRepository } from "@/src/services/orders.repository";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const ORDER_DTO = {
  id: "order-1",
  reference: "CMD-ABC123",
  status: "PREPARING" as const,
  storeSlug: "loirivoire",
  storeName: "LoirIvoire",
  isExpress: false,
  pickupStartIso: "2026-11-30T19:00:00Z",
  pickupEndIso: "2026-11-30T20:00:00Z",
  vatRatePercent: 5.5,
  paymentMethod: "ONSITE" as const,
  isPaid: false,
  qrToken: "token",
  pin: "123456",
  preparerFirstName: null,
  items: [
    {
      id: "item-1",
      productId: "fav-attieke-garba",
      name: "Attiéké frais",
      packagingLabel: "500g",
      quantity: 2,
      unitPrice: 3.5,
      image: { alt: "Attiéké" },
    },
  ],
  createdAtIso: "2026-11-30T17:00:00Z",
  updatedAtIso: "2026-11-30T17:00:00Z",
};

const SHOP_DTO = {
  slug: "loirivoire",
  name: "LoirIvoire",
  description: "",
  image: { url: null, fit: "cover" },
  rating: 4.8,
  reviewCount: 124,
  pickupMinutes: 10,
  city: "Saint-Étienne",
  neighborhood: "Bellevue",
  coordinates: { latitude: 45.424, longitude: 4.389 },
  distanceMeters: 1800,
  openingHours: { mon: { open: "08:00", close: "19:30" } },
  promo: null,
  isIndependent: true,
  phone: "04 77 32 18 40",
  address: { street: "32 rue des docteurs Charcot", postalCode: "42100", city: "Saint-Étienne" },
};

describe("ordersRepository", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("getActiveOrder", () => {
    it("maps the backend's active order", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          url.includes("/shops/") ? jsonResponse({ success: true, data: { shop: SHOP_DTO } }) : jsonResponse({ success: true, data: ORDER_DTO })
        )
      );

      const active = await ordersRepository.getActiveOrder();
      expect(active?.id).toBe(ORDER_DTO.id);
      expect(active?.reference).toBe(ORDER_DTO.reference);
      expect(active?.itemsSummary).toContain("Attiéké frais");
    });

    it("still maps the order when its store can't be loaded", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => (url.includes("/shops/") ? jsonResponse({ success: false }, 500) : jsonResponse({ success: true, data: ORDER_DTO })))
      );

      const active = await ordersRepository.getActiveOrder();
      expect(active?.id).toBe(ORDER_DTO.id);
    });

    it("returns null when there is no active order", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => jsonResponse({ success: true, data: null }))
      );

      expect(await ordersRepository.getActiveOrder()).toBeNull();
    });

    it("returns null on an unauthenticated/failed response", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => jsonResponse({ success: false }, 401))
      );

      expect(await ordersRepository.getActiveOrder()).toBeNull();
    });
  });

  describe("getOrderHistory", () => {
    it("asks for one page and maps the backend's history entries", async () => {
      const fetchMock = vi.fn(async () =>
          jsonResponse({
            success: true,
            data: { nextCursor: 3, totalCount: 7, orders: [
              {
                id: "order-1",
                reference: "CMD-ABC123",
                dateIso: "2026-11-30T17:00:00Z",
                storeName: "LoirIvoire",
                isExpress: true,
                amount: 7,
                status: "COMPLETED",
              },
            ] },
          })
      );
      vi.stubGlobal("fetch", fetchMock);

      const history = await ordersRepository.getOrderHistory({ limit: 3 });
      expect(fetchMock).toHaveBeenCalledWith("/api/orders?cursor=0&limit=3", expect.anything());
      expect(history.totalCount).toBe(7);
      expect(history.nextCursor).toBe(3);
      expect(history.entries[0]).toMatchObject({ id: "order-1", fulfillmentLabel: "Click & Collect Express" });
    });

    it("returns an empty summary on a failed response", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => jsonResponse({ success: false }, 500))
      );

      expect(await ordersRepository.getOrderHistory()).toEqual({ entries: [], nextCursor: null, totalCount: 0 });
    });
  });
});

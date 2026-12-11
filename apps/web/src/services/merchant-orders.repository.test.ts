import { afterEach, describe, expect, it, vi } from "vitest";

import { merchantOrderRepository } from "./merchant-orders.repository";

const ORDER = {
  id: "o1",
  number: "CMD-1",
  customerName: "Jane D.",
  status: "a-preparer",
  isUrgent: false,
  pickupAtIso: "2026-12-02T15:00:00Z",
  receivedAtIso: "2026-12-02T12:00:00Z",
  note: null,
  refusalReasonId: null,
  items: [{ id: "i1", name: "Mangue", imageUrl: null, quantity: 2, unitLabel: "la pièce", unitPrice: 2, isAvailable: true, isPacked: false }],
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("merchantOrderRepository", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks the active-shop proxy for one page of a chip and maps the DTO", async () => {
    const fetchMock = vi.fn(async () => json({ data: { orders: [ORDER], nextCursor: 20, totalCount: 41 } }));
    vi.stubGlobal("fetch", fetchMock);
    const page = await merchantOrderRepository.getOrdersPage({ filter: "termine", search: " CMD-1 ", cursor: 0 });
    expect(fetchMock).toHaveBeenCalledWith("/api/merchant/orders?filtre=termine&cursor=0&q=CMD-1", expect.objectContaining({ method: "GET" }));
    expect(page).toMatchObject({ nextCursor: 20, totalCount: 41 });
    expect(page.orders[0]).toMatchObject({ id: "o1", note: undefined, items: [{ image: { src: undefined, alt: "Mangue" } }] });
  });

  it("reads the shop-wide stats", async () => {
    const stats = { orderCounts: { toutes: 1, "a-preparer": 1, pret: 0, termine: 0 }, revenue: { today: 0, completedToday: 0, averageBasket: 0, yesterday: 0, changePercent: null }, lowStockCount: 2 };
    const fetchMock = vi.fn(async () => json({ data: stats }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await merchantOrderRepository.getStats()).toEqual(stats);
    expect(fetchMock).toHaveBeenCalledWith("/api/merchant/stats", expect.objectContaining({ method: "GET" }));
  });

  it("sends only the status transition (and the refusal reason)", async () => {
    const fetchMock = vi.fn(async () => json({ data: { ...ORDER, status: "refuse", refusalReasonId: "rupture-stock" } }));
    vi.stubGlobal("fetch", fetchMock);
    await merchantOrderRepository.updateOrder("o1", { status: "refuse", refusalReasonId: "rupture-stock", customerName: "ignored" });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ status: "refuse", refusalReasonId: "rupture-stock" });
  });

  it("surfaces the API's own error message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ message: "Tous les articles disponibles doivent être emballés.", code: "ORDER_NOT_PACKED" }, 409)));
    await expect(merchantOrderRepository.updateOrder("o1", { status: "pret" })).rejects.toThrow("Tous les articles disponibles doivent être emballés.");
  });

  it("sends the filters panel and maps the new order fields", async () => {
    const fetchMock = vi.fn(async () =>
      json({
        data: {
          orders: [{ ...ORDER, status: "pret", readyAtIso: "2026-12-02T14:00:00Z", closedAtIso: null, handedOverBy: null, packingPhotoUrl: "/media/p.jpg", packingPhotoAtIso: "2026-12-02T13:50:00Z" }],
          nextCursor: null,
          totalCount: 1,
          slotCounts: { tous: 1, aujourdhui: 1, demain: 0, urgent: 0 },
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const page = await merchantOrderRepository.getOrdersPage({ filter: "pret", slot: "aujourdhui", states: ["pret-photo", "incident"], cursor: 10, limit: 10 });
    expect(fetchMock).toHaveBeenCalledWith("/api/merchant/orders?filtre=pret&cursor=10&creneau=aujourdhui&etat=pret-photo%2Cincident&limit=10", expect.anything());
    expect(page.slotCounts).toEqual({ tous: 1, aujourdhui: 1, demain: 0, urgent: 0 });
    expect(page.orders[0]).toMatchObject({ readyAtIso: "2026-12-02T14:00:00Z", closedAtIso: undefined, packingPhoto: { src: "/media/p.jpg", takenAtIso: "2026-12-02T13:50:00Z" } });
  });

  it("checks a pickup code and marks articles unavailable through their own routes", async () => {
    const fetchMock = vi.fn(async () => json({ data: ORDER }));
    vi.stubGlobal("fetch", fetchMock);
    await merchantOrderRepository.checkPickup({ pin: "123456" });
    await merchantOrderRepository.markItemsUnavailable("o1", ["i1"]);
    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toBe("/api/merchant/orders/pickup-check");
    expect(JSON.parse(calls[0][1].body as string)).toEqual({ pin: "123456" });
    expect(calls[1][0]).toBe("/api/merchant/orders/o1/unavailable-items");
    expect(JSON.parse(calls[1][1].body as string)).toEqual({ itemIds: ["i1"] });
  });

  it("refuses a non-image packing photo before uploading", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(merchantOrderRepository.uploadPackingPhoto("o1", new File(["x"], "a.pdf", { type: "application/pdf" }))).rejects.toThrow("JPEG, PNG ou WebP");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resolves a missing order to null", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ code: "ORDER_NOT_FOUND" }, 404)));
    expect(await merchantOrderRepository.getOrder("nope")).toBeNull();
  });
});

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

  it("resolves a missing order to null", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ code: "ORDER_NOT_FOUND" }, 404)));
    expect(await merchantOrderRepository.getOrder("nope")).toBeNull();
  });
});

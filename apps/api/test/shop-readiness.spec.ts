import { buildReadiness, type ShopReadinessFacts } from "../src/merchant/shop-readiness.js";

const READY: ShopReadinessFacts = {
  status: "ACTIVE",
  hasLocation: true,
  openDays: 6,
  phone: "04 77 00 00 00",
  productsInStock: 10,
  reachableManagers: 1,
  managersWithPush: 0,
  cardPaymentsEnabled: false,
  alertTestedAt: null,
  openedAt: null,
  ordersPausedAt: null,
};

describe("buildReadiness", () => {
  it("can open with every required item, even without card payments, push or a test alert", () => {
    const readiness = buildReadiness(READY);
    expect(readiness).toMatchObject({ canOpen: true, isOnline: false });
    expect(readiness.items.filter((item) => !item.done).map((item) => item.key)).toEqual(["card-payments", "push", "alert-test"]);
  });

  it.each<[string, Partial<ShopReadinessFacts>]>([
    ["approved", { status: "PENDING" }],
    ["location", { hasLocation: false }],
    ["opening-hours", { openDays: 0 }],
    ["phone", { phone: "  " }],
    ["products", { productsInStock: 9 }],
    ["reachable-manager", { reachableManagers: 0 }],
  ])("can't open without %s", (key, change) => {
    const readiness = buildReadiness({ ...READY, ...change });
    expect(readiness.canOpen).toBe(false);
    expect(readiness.items.find((item) => item.key === key)).toMatchObject({ done: false, required: true });
  });

  it("is online only when approved and opened — a suspended shop isn't", () => {
    const openedAt = new Date("2026-12-10T09:00:00Z");
    expect(buildReadiness({ ...READY, openedAt }).isOnline).toBe(true);
    expect(buildReadiness({ ...READY, openedAt, status: "SUSPENDED" }).isOnline).toBe(false);
  });
});

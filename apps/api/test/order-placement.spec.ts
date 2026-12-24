import { DEFAULT_PLATFORM_RULES, type PlaceOrderRequest } from "@42markets/contracts";

import { effectivePrice } from "../src/catalog/product-rules.js";
import type { OrderNotifier } from "../src/notifications/order-notifier.js";
import { OrdersService } from "../src/orders/orders.service.js";
import type { PaymentGateway } from "../src/payments/payment-gateway.js";
import type { PaymentsService } from "../src/payments/payments.service.js";
import type { PlatformRulesService } from "../src/platform/platform-rules.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const days = (count: number) => new Date(Date.now() + count * DAY_MS);

describe("effectivePrice", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const at = (offsetDays: number) => new Date(now.getTime() + offsetDays * DAY_MS);

  it("is the reduced price while the promotion runs, the regular one before and after it", () => {
    const promo = { price: 3.2, compareAtPrice: 4.25 };
    expect(effectivePrice({ ...promo, promoStartsAt: at(-2), promoEndsAt: at(2) }, now)).toBe(3.2);
    expect(effectivePrice({ ...promo, promoStartsAt: null, promoEndsAt: null }, now)).toBe(3.2);
    expect(effectivePrice({ ...promo, promoStartsAt: at(-10), promoEndsAt: at(-1) }, now)).toBe(4.25);
    expect(effectivePrice({ ...promo, promoStartsAt: at(1), promoEndsAt: at(5) }, now)).toBe(4.25);
  });

  it("is the price itself without a genuine crossed-out price", () => {
    expect(effectivePrice({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: at(-1) }, now)).toBe(3);
    expect(effectivePrice({ price: 3, compareAtPrice: 2, promoStartsAt: null, promoEndsAt: at(-1) }, now)).toBe(3);
  });
});

/** A shop open every day 8h–20h, one product; the order is placed on a slot two days ahead. */
function fakeDb(product: { price: number; compareAtPrice: number | null; promoStartsAt: Date | null; promoEndsAt: Date | null; stockQuantity: number }) {
  const hours = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => [day, { open: "08:00", close: "20:00" }]));
  const state = {
    stock: product.stockQuantity,
    orders: [] as Array<Record<string, unknown>>,
    /** Hold the first transaction until the second request has passed its replay check (a true double click). */
    gate: null as Promise<void> | null,
    /** Keys being inserted by a transaction not committed yet — like Postgres, a second insert waits for it, then fails. */
    inFlight: new Map<string, Promise<void>>(),
    /** The replay check runs before the other request committed (it then waits on the product row lock). */
    missNextReplayCheck: false,
  };
  const row = { id: "p1", name: "Igname", packagingLabel: "1 kg", imageUrl: null, shopId: "s1", isActive: true, ...product };

  const findOrder = (where: { userId_idempotencyKey: { userId: string; idempotencyKey: string } }) =>
    state.orders.find((order) => order.userId === where.userId_idempotencyKey.userId && order.idempotencyKey === where.userId_idempotencyKey.idempotencyKey) ?? null;

  const client = {
    shop: { findFirst: async () => ({ id: "s1", name: "LoirIvoire", openingHours: hours, ordersPausedAt: null }) },
    product: {
      findMany: async () => [{ ...row, stockQuantity: state.stock }],
      findUnique: async () => ({ stockQuantity: state.stock }),
    },
    order: {
      findUnique: async ({ where }: { where: Parameters<typeof findOrder>[0] }) => (state.missNextReplayCheck ? ((state.missNextReplayCheck = false), null) : findOrder(where)),
      updateMany: async ({ where, data }: { where: { id: string; status: string }; data: Record<string, unknown> }) => {
        const rows = state.orders.filter((order) => order.id === where.id && order.status === where.status);
        rows.forEach((order) => Object.assign(order, data));
        return { count: rows.length };
      },
    },
    user: { findUniqueOrThrow: async () => ({ email: "jane@example.com" }) },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      // Changes are applied only if the transaction commits (like Postgres).
      let stock = state.stock;
      let created: Record<string, unknown> | null = null;
      let commit = () => {};
      const committed = new Promise<void>((resolve) => (commit = resolve));
      let ownKey: string | null = null;
      const tx = {
        product: {
          updateMany: async ({ data }: { data: { stockQuantity: { decrement: number } } }) => {
            if (stock < data.stockQuantity.decrement) return { count: 0 };
            stock -= data.stockQuantity.decrement;
            return { count: 1 };
          },
          findUnique: async () => ({ stockQuantity: stock }),
        },
        order: {
          create: async ({ data }: { data: Record<string, unknown> & { items: { create: Array<Record<string, unknown>> } } }) => {
            const key = data.idempotencyKey ? `${String(data.userId)}:${String(data.idempotencyKey)}` : null;
            const pending = key ? state.inFlight.get(key) : undefined;
            if (key && !pending) {
              state.inFlight.set(key, committed);
              ownKey = key;
            }
            if (state.gate) await state.gate;
            if (pending) await pending;
            if (key && (pending || state.orders.some((order) => order.userId === data.userId && order.idempotencyKey === data.idempotencyKey))) {
              throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
            }
            created = {
              status: "PREPARING",
              refusalReason: null,
              cancelledBy: null,
              cancelledAt: null,
              acceptedAt: null,
              acceptanceDeadlineAt: null,
              paymentStatus: "NONE",
              authorizedAmountCents: null,
              capturedAmountCents: null,
              preparerFirstName: null,
              preparationStartedAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
              ...data,
              shop: { slug: "loirivoire" },
              items: data.items.create.map((item) => ({ accrocheLabel: null, isAvailable: true, ...item })),
            };
            return created;
          },
        },
        orderEvent: { create: async () => ({}) },
        cart: { upsert: async () => ({}) },
      };
      try {
        const result = await fn(tx);
        state.stock = stock;
        if (created) state.orders.push(created);
        return result;
      } finally {
        commit();
        if (ownKey) state.inFlight.delete(ownKey);
      }
    },
  };
  return { prisma: { client } as unknown as PrismaService, state };
}

function service(prisma: PrismaService): OrdersService {
  const notifier = { notifyShop: async () => {} } as unknown as OrderNotifier;
  const gateway = { isEnabled: () => false } as unknown as PaymentGateway;
  const rules = { get: async () => DEFAULT_PLATFORM_RULES } as unknown as PlatformRulesService;
  return new OrdersService(prisma, notifier, gateway, {} as PaymentsService, rules);
}

function request(quantity: number, idempotencyKey?: string, paymentMethod: PlaceOrderRequest["paymentMethod"] = "onsite"): PlaceOrderRequest {
  const day = days(2);
  const dateIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(day);
  // 10h–11h Paris that day (UTC+1 in winter, UTC+2 in summer — both inside 8h–20h).
  const startIso = new Date(`${dateIso}T09:00:00Z`).toISOString();
  const endIso = new Date(`${dateIso}T10:00:00Z`).toISOString();
  return {
    storeSlug: "loirivoire",
    storeName: "LoirIvoire",
    lines: [{ id: "l1", productId: "p1", name: "Igname", packagingLabel: "1 kg", quantity, unitPrice: 0.01, image: { alt: "Igname" } }],
    slot: { kind: "window", startIso, endIso },
    paymentMethod,
    idempotencyKey,
  };
}

describe("OrdersService.placeOrder", () => {
  it("returns the same order when the same checkout attempt is sent again", async () => {
    const { prisma, state } = fakeDb({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null, stockQuantity: 10 });
    const orders = service(prisma);
    const first = await orders.placeOrder("u1", request(2, "attempt-123456"));
    const second = await orders.placeOrder("u1", request(2, "attempt-123456"));
    expect(second.id).toBe(first.id);
    expect(state.orders).toHaveLength(1);
    expect(state.stock).toBe(8);
  });

  it("places one order for two simultaneous identical requests (double click), stock taken once", async () => {
    const { prisma, state } = fakeDb({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null, stockQuantity: 10 });
    let release = () => {};
    state.gate = new Promise((resolve) => (release = resolve));
    const orders = service(prisma);
    const both = Promise.all([orders.placeOrder("u1", request(2, "attempt-abcdef")), orders.placeOrder("u1", request(2, "attempt-abcdef"))]);
    setTimeout(release, 10);
    const [a, b] = await both;
    expect(a.id).toBe(b.id);
    expect(state.orders).toHaveLength(1);
    expect(state.stock).toBe(8);
  });

  it("places two orders for two different attempts", async () => {
    const { prisma, state } = fakeDb({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null, stockQuantity: 10 });
    const orders = service(prisma);
    await orders.placeOrder("u1", request(1, "attempt-one-1"));
    await orders.placeOrder("u1", request(1, "attempt-two-2"));
    expect(state.orders).toHaveLength(2);
  });

  it("charges the regular price once the promotion is over", async () => {
    const { prisma } = fakeDb({ price: 3.2, compareAtPrice: 4.25, promoStartsAt: days(-10), promoEndsAt: days(-1), stockQuantity: 10 });
    const order = await service(prisma).placeOrder("u1", request(1));
    expect(order.items[0].unitPrice).toBe(4.25);
  });

  it("charges the promotional price while it runs", async () => {
    const { prisma } = fakeDb({ price: 3.2, compareAtPrice: 4.25, promoStartsAt: days(-1), promoEndsAt: days(5), stockQuantity: 10 });
    const order = await service(prisma).placeOrder("u1", request(1));
    expect(order.items[0].unitPrice).toBe(3.2);
  });

  it("refuses more than the stock and says how many are left", async () => {
    const { prisma, state } = fakeDb({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null, stockQuantity: 15 });
    await expect(service(prisma).placeOrder("u1", request(20))).rejects.toMatchObject({ response: expect.objectContaining({ code: "INSUFFICIENT_STOCK", message: expect.stringContaining("il en reste 15") }) });
    expect(state.stock).toBe(15);
    expect(state.orders).toHaveLength(0);
  });

  it("a retry on the last units, which the first request just took, gets that order back — not 'plus en stock'", async () => {
    const { prisma, state } = fakeDb({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null, stockQuantity: 2 });
    const orders = service(prisma);
    const first = await orders.placeOrder("u1", request(2, "attempt-last-units"));
    expect(state.stock).toBe(0);
    state.missNextReplayCheck = true;
    const retry = await orders.placeOrder("u1", request(2, "attempt-last-units"));
    expect(retry.id).toBe(first.id);
    expect(state.orders).toHaveLength(1);
  });

  it("a card attempt whose payment page failed frees its key: the same key then places a real order", async () => {
    const { prisma, state } = fakeDb({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null, stockQuantity: 10 });
    const notifier = { notifyShop: async () => {} } as unknown as OrderNotifier;
    const gateway = { isEnabled: () => true, createCheckoutSession: async () => Promise.reject(new Error("stripe down")) } as unknown as PaymentGateway;
    const payments = {
      accountForCheckout: async () => "acct_1",
      cancelUnpaidOrder: async ({ orderId }: { orderId: string }) => {
        const order = state.orders.find((row) => row.id === orderId);
        if (order) Object.assign(order, { status: "CANCELLED", cancelledBy: "SYSTEM", paymentStatus: "FAILED" });
        state.stock += 1;
        return true;
      },
    } as unknown as PaymentsService;
    const rules = { get: async () => DEFAULT_PLATFORM_RULES } as unknown as PlatformRulesService;
    const orders = new OrdersService(prisma, notifier, gateway, payments, rules);

    await expect(orders.placeOrder("u1", request(1, "attempt-card-fail", "online"))).rejects.toMatchObject({ response: expect.objectContaining({ code: "PAYMENT_PROVIDER_ERROR" }) });
    expect(state.orders[0]).toMatchObject({ status: "CANCELLED", idempotencyKey: null });

    const onsite = await orders.placeOrder("u1", request(1, "attempt-card-fail", "onsite"));
    expect(onsite.status).not.toBe("CANCELLED");
    expect(state.orders).toHaveLength(2);
  });
});

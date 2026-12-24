import { randomBytes, randomInt } from "node:crypto";
import { Injectable } from "@nestjs/common";
import {
  CHECKOUT_SESSION_TTL_MINUTES,
  nextCursorOf,
  ONLINE_PAYMENT_MAX_DAYS_AHEAD,
  openingHoursSchema,
  type OrderDto,
  type OrderHistoryPageResponse,
  type PlaceOrderRequest,
  type PlaceOrderResponse,
} from "@42markets/contracts";
import type { Order, OrderItem, Prisma } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { OrderNotifier } from "../notifications/order-notifier.js";
import { PaymentsService, toCents } from "../payments/payments.service.js";
import { PaymentGateway } from "../payments/payment-gateway.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { effectivePrice } from "../catalog/product-rules.js";
import { acceptanceDeadline, isAcceptanceExpiry } from "./order-acceptance.js";
import { canCustomerCancel, recordOrderEvent } from "./order-events.js";
import { resolvePickupWindow } from "./pickup-slot.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";
import { PlatformRulesService } from "../platform/platform-rules.service.js";

// Matches apps/web's VAT_RATE_PERCENT (src/lib/constants.ts) — duplicated,
// not imported: that constant lives in the frontend app, not a shared
// package. Keep both in sync by hand if French food VAT ever changes.
const VAT_RATE_PERCENT = 5.5;

const ORDER_INCLUDE = { items: true, shop: { select: { slug: true } } } as const;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: OrderNotifier,
    private readonly gateway: PaymentGateway,
    private readonly payments: PaymentsService,
    private readonly platformRules: PlatformRulesService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async placeOrder(userId: string, input: PlaceOrderRequest): Promise<PlaceOrderResponse> {
    if (input.lines.length === 0) {
      throw AppError.badRequest("EMPTY_CART", "Le panier est vide.");
    }

    // A replay of the same checkout attempt (double click, network retry) returns the order already placed.
    const replayed = await this.findReplayedOrder(userId, input.idempotencyKey);
    if (replayed) return replayed;

    // Card payment exists only once the provider is configured (Stripe keys).
    const byCard = input.paymentMethod === "online";
    if (byCard && !this.gateway.isEnabled()) {
      throw AppError.badRequest("PAYMENT_METHOD_UNAVAILABLE", "Le paiement par carte n'est pas encore disponible : réglez sur place au retrait.");
    }

    const shop = await this.db.shop.findFirst({
      where: { slug: input.storeSlug, ...LISTED_SHOP },
      select: { id: true, name: true, openingHours: true, ordersPausedAt: true },
    });
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Cette épicerie n'accepte pas de commandes.");
    if (shop.ordersPausedAt) {
      throw AppError.conflict("SHOP_PAUSED", `${shop.name} ne prend pas de nouvelles commandes pour le moment. Réessayez plus tard ou choisissez une autre épicerie.`);
    }
    // By card, the sale is made on the shop's own Stripe account: card payments and payouts must be active there.
    const stripeAccountId = byCard ? await this.payments.accountForCheckout(shop.id) : null;

    const hours = openingHoursSchema.safeParse(shop.openingHours);
    const now = new Date();
    const rules = await this.platformRules.get();
    const { start: pickupStartAt, end: pickupEndAt, isExpress } = resolvePickupWindow(input.slot, hours.success ? hours.data : {}, now, rules);
    // A card hold lasts ~7 days: it must still be valid at pickup.
    if (byCard && pickupStartAt.getTime() > now.getTime() + ONLINE_PAYMENT_MAX_DAYS_AHEAD * 86_400_000) {
      throw AppError.badRequest(
        "ONLINE_PAYMENT_TOO_FAR",
        `Le paiement par carte est possible pour un retrait dans les ${ONLINE_PAYMENT_MAX_DAYS_AHEAD} prochains jours. Choisissez un créneau plus proche ou réglez sur place.`
      );
    }

    // Only productId + quantity are trusted from the client (see
    // placeOrderRequestSchema): the same product twice is merged.
    const quantities = new Map<string, number>();
    for (const line of input.lines) quantities.set(line.productId, (quantities.get(line.productId) ?? 0) + line.quantity);

    const products = await this.db.product.findMany({ where: { id: { in: [...quantities.keys()] }, shopId: shop.id, isActive: true } });
    const missing = [...quantities.keys()].filter((productId) => !products.some((product) => product.id === productId));
    if (missing.length > 0) {
      throw AppError.conflict("PRODUCTS_UNAVAILABLE", "Certains articles de votre panier ne sont plus proposés par cette épicerie.", missing.map((productId) => ({ field: `lines.${productId}`, message: "Article indisponible." })));
    }

    const id = createId();
    const reference = `CMD-${id.slice(-6).toUpperCase()}`;
    const qrToken = randomBytes(16).toString("base64url");
    const pin = String(randomInt(100_000, 1_000_000));

    const order = await this.createOrderOnce(userId, input.idempotencyKey, () => this.db.$transaction(async (tx) => {
      // Reserve the units: a conditional decrement, so two concurrent
      // checkouts can never both take the last unit.
      for (const product of products) {
        const quantity = quantities.get(product.id) ?? 0;
        const reserved = await tx.product.updateMany({ where: { id: product.id, stockQuantity: { gte: quantity } }, data: { stockQuantity: { decrement: quantity } } });
        if (reserved.count === 0) {
          const left = Math.max(0, (await tx.product.findUnique({ where: { id: product.id }, select: { stockQuantity: true } }))?.stockQuantity ?? 0);
          throw AppError.conflict(
            "INSUFFICIENT_STOCK",
            left > 0
              ? `Stock insuffisant pour « ${product.name} » : il en reste ${left}. Ajustez la quantité dans votre cabas.`
              : `« ${product.name} » n'est plus en stock. Retirez-le de votre cabas pour continuer.`,
            [{ field: `lines.${product.id}`, message: String(left) }]
          );
        }
      }

      const created = await tx.order.create({
        data: {
          id,
          userId,
          reference,
          shopId: shop.id,
          storeName: shop.name,
          note: input.note || null,
          isExpress,
          pickupStartAt,
          pickupEndAt,
          vatRatePercent: VAT_RATE_PERCENT,
          paymentMethod: byCard ? "ONLINE" : "ONSITE",
          isPaid: false,
          // Paid on site, the order reaches the shop now; by card, once authorized (see PaymentsService).
          ...(byCard ? {} : { acceptanceDeadlineAt: acceptanceDeadline(now, hours.success ? hours.data : {}, pickupEndAt, rules.acceptanceMinutes) }),
          // By card: invisible to the shop until the card is authorized (webhook).
          ...(byCard
            ? {
                status: "AWAITING_PAYMENT" as const,
                paymentStatus: "PENDING" as const,
                stripeAccountId,
                // The commission rate is frozen now: a later change never reprices this order.
                platformFeePercent: rules.commissionPercent,
                authorizedAmountCents: toCents(products.reduce((sum, product) => sum + effectivePrice(product, now) * (quantities.get(product.id) ?? 0), 0)),
              }
            : {}),
          qrToken,
          pin,
          idempotencyKey: input.idempotencyKey ?? null,
          items: {
            create: products.map((product) => ({
              id: createId(),
              productId: product.id,
              name: product.name,
              packagingLabel: product.packagingLabel,
              quantity: quantities.get(product.id) ?? 0,
              // The price the customer saw: a promotion that ended (or hasn't started) no longer applies.
              unitPrice: effectivePrice(product, now),
              image: { src: product.imageUrl ?? undefined, alt: product.name },
            })),
          },
        },
        include: ORDER_INCLUDE,
      });

      await recordOrderEvent(tx, { orderId: id, type: "PLACED", actor: "CUSTOMER", actorUserId: userId });

      // The cart that funded this order is now spent — matches the
      // frontend's own `clear()` call on a successful place-order. By card,
      // only once the payment page exists (openCheckout): if it can't be
      // opened the order is cancelled and the customer keeps their cart.
      if (!byCard) await this.clearCart(tx, userId);

      return created;
    }));
    if ("replayed" in order) return order.replayed;

    if (!byCard) {
      await this.notifier.notifyShop(order, "placed");
      return { ...toOrderDto(order), checkoutUrl: null };
    }
    return this.openCheckout(userId, order);
  }

  private async findReplayedOrder(userId: string, idempotencyKey: string | undefined): Promise<PlaceOrderResponse | null> {
    if (!idempotencyKey) return null;
    const existing = await this.db.order.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } }, include: ORDER_INCLUDE });
    // The Stripe page of a card order is reopened from the order page ("Reprendre le paiement").
    return existing ? { ...toOrderDto(existing), checkoutUrl: null } : null;
  }

  /**
   * Two identical requests at the same instant both pass the replay check:
   * the unique (user, key) index lets one transaction commit, the other rolls
   * back (its stock reservation with it) and answers with the winner's order.
   * The loser can also fail earlier — e.g. INSUFFICIENT_STOCK on the last
   * units, which the winner just took: whatever the error, a request with a
   * key looks for the winner's order before giving up, so a network retry
   * never reads "plus en stock" for an order that exists.
   */
  private async createOrderOnce<T>(userId: string, idempotencyKey: string | undefined, create: () => Promise<T>): Promise<T | { replayed: PlaceOrderResponse }> {
    try {
      return await create();
    } catch (error) {
      const replayed = idempotencyKey || isUniqueViolation(error) ? await this.findReplayedOrder(userId, idempotencyKey) : null;
      if (replayed) return { replayed };
      throw error;
    }
  }

  private async clearCart(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.cart.upsert({
      where: { userId },
      create: { id: createId(), userId, storeSlug: null, storeName: null, lines: [] },
      update: { storeSlug: null, storeName: null, lines: [] },
    });
  }

  /** Last step of a card order: the Stripe page. If it can't be created, the order is cancelled (stock back). */
  private async openCheckout(userId: string, order: Order): Promise<PlaceOrderResponse> {
    const user = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    const frontend = process.env.FRONTEND_URL ?? "http://localhost:3000";
    try {
      // Set by placeOrder for every card order; never charge without a shop to pay.
      const accountId = order.stripeAccountId;
      if (!accountId) throw AppError.badRequest("SHOP_CARD_PAYMENT_UNAVAILABLE", "Cette épicerie n'accepte pas encore le paiement par carte : réglez sur place au retrait.");
      const session = await this.gateway.createCheckoutSession({
        orderId: order.id,
        reference: order.reference,
        storeName: order.storeName,
        amountCents: order.authorizedAmountCents ?? 0,
        customerEmail: user.email,
        successUrl: `${frontend}/main/commandes/${order.id}?paiement=ok`,
        cancelUrl: `${frontend}/main/commandes/${order.id}?paiement=annule`,
        expiresAt: new Date(Date.now() + CHECKOUT_SESSION_TTL_MINUTES * 60_000 + 60_000),
        accountId,
      });
      const updated = await this.db.$transaction(async (tx) => {
        await this.clearCart(tx, userId);
        return tx.order.update({ where: { id: order.id }, data: { stripeCheckoutSessionId: session.id }, include: ORDER_INCLUDE });
      });
      return { ...toOrderDto(updated), checkoutUrl: session.url };
    } catch (error) {
      await this.payments.cancelUnpaidOrder({ orderId: order.id }, "FAILED");
      // This attempt placed nothing: free its key, so a retry with it (e.g. "réglez sur place") places a real
      // order instead of replaying this cancelled one as a success.
      await this.db.order.updateMany({ where: { id: order.id, status: "CANCELLED" }, data: { idempotencyKey: null } }).catch(() => undefined);
      if (error instanceof AppError) throw error;
      throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Le service de paiement ne répond pas : votre commande n'a pas été passée. Réessayez ou réglez sur place.");
    }
  }

  /** Newest first, one page at a time. */
  async getHistory(userId: string, page: { cursor: number; limit: number }): Promise<OrderHistoryPageResponse> {
    const [orders, totalCount] = await Promise.all([
      this.db.order.findMany({
        where: { userId },
        include: { items: { select: { unitPrice: true, quantity: true, isAvailable: true } }, review: { select: { id: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: page.cursor,
        take: page.limit,
      }),
      this.db.order.count({ where: { userId } }),
    ]);
    const entries = orders.map((order) => ({
      id: order.id,
      reference: order.reference,
      dateIso: order.createdAt.toISOString(),
      storeName: order.storeName,
      isExpress: order.isExpress,
      amount: order.items.reduce((sum, item) => (item.isAvailable ? sum + item.unitPrice * item.quantity : sum), 0),
      status: order.status,
      isPaid: order.isPaid,
      hasReview: order.review !== null,
    }));
    return { orders: entries, nextCursor: nextCursorOf(page.cursor, page.limit, totalCount), totalCount };
  }

  async getActive(userId: string): Promise<OrderDto | null> {
    const order = await this.db.order.findFirst({
      // A card order still awaiting payment is shown too: the customer can resume or cancel it.
      where: { userId, status: { in: ["AWAITING_PAYMENT", "PREPARING", "READY"] } },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return order ? toOrderDto(order) : null;
  }

  async getById(userId: string, id: string): Promise<OrderDto> {
    const order = await this.db.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order || order.userId !== userId) {
      throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    }
    return toOrderDto(order);
  }

  /** The Stripe page of a card order not paid yet, while it's still open. */
  async resumePayment(userId: string, id: string): Promise<string> {
    const order = await this.db.order.findUnique({ where: { id } });
    if (!order || order.userId !== userId) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    return this.payments.resumeUrl(order);
  }

  /** Back from the payment page: confirms a paid order right away (see PaymentsService.syncCheckout), then returns it. */
  async syncPayment(userId: string, id: string): Promise<OrderDto> {
    const order = await this.db.order.findUnique({ where: { id } });
    if (!order || order.userId !== userId) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    await this.payments.syncCheckout(order);
    return this.getById(userId, id);
  }
}

type OrderWithItems = Order & { shop: { slug: string }; items: OrderItem[] };

function toOrderDto(order: OrderWithItems): OrderDto {
  return {
    id: order.id,
    reference: order.reference,
    status: order.status,
    storeSlug: order.shop.slug,
    storeName: order.storeName,
    refusalReason: order.refusalReason,
    cancelledBy: order.cancelledBy,
    canCancel: canCustomerCancel(order),
    acceptedAtIso: order.acceptedAt?.toISOString() ?? null,
    acceptanceDeadlineIso: order.acceptedAt === null ? (order.acceptanceDeadlineAt?.toISOString() ?? null) : null,
    acceptanceExpired: isAcceptanceExpiry(order),
    isExpress: order.isExpress,
    pickupStartIso: order.pickupStartAt.toISOString(),
    pickupEndIso: order.pickupEndAt.toISOString(),
    vatRatePercent: order.vatRatePercent,
    paymentMethod: order.paymentMethod,
    isPaid: order.isPaid,
    paymentStatus: order.paymentStatus,
    authorizedAmount: order.authorizedAmountCents === null ? null : order.authorizedAmountCents / 100,
    capturedAmount: order.capturedAmountCents === null ? null : order.capturedAmountCents / 100,
    qrToken: order.qrToken,
    pin: order.pin,
    preparerFirstName: order.preparerFirstName,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      packagingLabel: item.packagingLabel,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      image: item.image as OrderDto["items"][number]["image"],
      accrocheLabel: item.accrocheLabel ?? undefined,
      isAvailable: item.isAvailable,
    })),
    createdAtIso: order.createdAt.toISOString(),
    updatedAtIso: order.updatedAt.toISOString(),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";
}

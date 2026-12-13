import { Injectable, Logger } from "@nestjs/common";
import { type MerchantPayoutsResponse, openingHoursSchema, platformFeeCents, type StripeAccountStatusDto, toStripeRequirements } from "@42markets/contracts";
import type { Order, Prisma } from "@42markets/db";

import { AppError } from "../common/app-error.js";
import { OrderNotifier } from "../notifications/order-notifier.js";
import { acceptanceDeadline } from "../orders/order-acceptance.js";
import { recordOrderEvent, releaseStock } from "../orders/order-events.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { type ConnectedAccountSnapshot, type PaymentWebhookEvent, PaymentGateway } from "./payment-gateway.js";
import { deriveStripeAccountStatus, disabledReasonLabel } from "./stripe-account-status.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";
import { PlatformRulesService } from "../platform/platform-rules.service.js";

type HoldOrder = Pick<Order, "id" | "paymentMethod" | "paymentStatus" | "stripePaymentIntentId" | "stripeCheckoutSessionId" | "stripeAccountId">;

/** What a capture at handover charged, and the platform's share of it. */
export interface HandoverCapture {
  capturedCents: number;
  /** Null when the payment isn't routed to a shop account (orders paid before Connect). */
  platformFeeCents: number | null;
}

/** Euros (the app's prices) → cents (Stripe's amounts). */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Everything that moves money on an order paid by card: confirming the
 * authorization (webhook), releasing the hold when the order won't be
 * handed over, capturing the real amount at pickup.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGateway,
    private readonly notifier: OrderNotifier,
    private readonly platformRules: PlatformRulesService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  isCardPaymentEnabled(): boolean {
    return this.gateway.isEnabled();
  }

  /** Processes a verified webhook event once (Stripe retries deliveries). */
  async handleWebhookEvent(event: PaymentWebhookEvent): Promise<void> {
    if (event.kind === "ignored") return;
    if (await this.db.stripeWebhookEvent.findUnique({ where: { id: event.id } })) return;

    switch (event.kind) {
      case "checkout-completed":
        await this.confirmAuthorization(event.sessionId, event.paymentIntentId);
        break;
      // Page expired or payment failed: the card was never authorized (FAILED, vs CANCELLED = a hold released).
      case "checkout-expired":
      case "checkout-failed":
        await this.cancelUnpaidOrder({ sessionId: event.sessionId }, "FAILED");
        break;
      case "hold-cancelled":
        await this.markHoldLost(event.paymentIntentId);
        break;
      case "account-updated":
        await this.syncAccountById(event.accountId);
        break;
    }
    // Recorded after success: a failure makes Stripe retry, and a retry of a
    // processed event is a no-op thanks to the conditional updates above.
    await this.db.stripeWebhookEvent.upsert({ where: { id: event.id }, create: { id: event.id, type: event.kind }, update: {} });
  }

  /** The card is authorized: the order becomes visible to the shop, which is told about it. */
  private async confirmAuthorization(sessionId: string, paymentIntentId: string | null): Promise<void> {
    const order = await this.db.order.findUnique({ where: { stripeCheckoutSessionId: sessionId } });
    if (!order || !paymentIntentId) return;
    if (order.status !== "AWAITING_PAYMENT") {
      // Paid after the order was already cancelled (by the customer, the sweep or an expired page):
      // the authorization must not stay on their card for a week.
      if (order.status === "CANCELLED") await this.releaseLateAuthorization(order, paymentIntentId);
      return;
    }
    if (!(await this.gateway.isAuthorized(paymentIntentId, order.stripeAccountId))) {
      this.logger.warn(`Order ${order.reference}: checkout completed but payment ${paymentIntentId} is not capturable`);
      return;
    }
    // The order reaches the shop now: its acceptance clock starts here, not when the payment page opened.
    const shop = await this.db.shop.findUnique({ where: { id: order.shopId }, select: { openingHours: true } });
    const hours = openingHoursSchema.safeParse(shop?.openingHours);
    const { acceptanceMinutes } = await this.platformRules.get();
    const acceptanceDeadlineAt = acceptanceDeadline(new Date(), hours.success ? hours.data : {}, order.pickupEndAt, acceptanceMinutes);
    const confirmed = await this.db.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "AWAITING_PAYMENT" },
        data: { status: "PREPARING", paymentStatus: "AUTHORIZED", stripePaymentIntentId: paymentIntentId, acceptanceDeadlineAt },
      });
      if (updated.count === 0) return false;
      await recordOrderEvent(tx, { orderId: order.id, type: "PAYMENT_AUTHORIZED", actor: "SYSTEM", data: { amountCents: order.authorizedAmountCents } });
      return true;
    });
    if (!confirmed) {
      // The order was cancelled in the meantime (e.g. by the customer): don't keep the money on hold.
      await this.safeCancel(paymentIntentId, order.stripeAccountId);
      return;
    }
    await this.notifier.notifyShop({ ...order, acceptanceDeadlineAt }, "placed");
  }

  private async releaseLateAuthorization(order: Pick<Order, "id" | "reference" | "stripePaymentIntentId" | "stripeAccountId">, paymentIntentId: string): Promise<void> {
    if (order.stripePaymentIntentId === paymentIntentId) return; // already handled (event replayed)
    await this.safeCancel(paymentIntentId, order.stripeAccountId);
    await this.db.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "CANCELLED", stripePaymentIntentId: paymentIntentId } });
      await recordOrderEvent(tx, { orderId: order.id, type: "PAYMENT_CANCELLED", actor: "SYSTEM", data: { reason: "paid-after-cancellation" } });
    });
    this.logger.warn(`Order ${order.reference}: card authorized after cancellation, hold released`);
  }

  /**
   * An order whose card payment never went through: cancelled, stock back
   * on the shelf. Used by the webhook (page expired/failed) and by the
   * worker's sweep for pages abandoned without any webhook.
   */
  async cancelUnpaidOrder(where: { sessionId: string } | { orderId: string }, outcome: "CANCELLED" | "FAILED"): Promise<boolean> {
    const order = await this.db.order.findFirst({
      where: "sessionId" in where ? { stripeCheckoutSessionId: where.sessionId } : { id: where.orderId },
      include: { items: true },
    });
    if (!order || order.status !== "AWAITING_PAYMENT") return false;
    const cancelled = await this.db.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "AWAITING_PAYMENT" },
        data: { status: "CANCELLED", cancelledBy: "SYSTEM", cancelledAt: new Date(), paymentStatus: outcome },
      });
      if (updated.count === 0) return false;
      await releaseStock(tx, order.shopId, order.items);
      await recordOrderEvent(tx, { orderId: order.id, type: outcome === "FAILED" ? "PAYMENT_FAILED" : "PAYMENT_CANCELLED", actor: "SYSTEM" });
      return true;
    });
    if (cancelled && "orderId" in where && order.stripeCheckoutSessionId) await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId, order.stripeAccountId);
    return cancelled;
  }

  /** Stripe dropped the hold (e.g. 7 days passed): the order stays, to be paid at the counter. */
  private async markHoldLost(paymentIntentId: string): Promise<void> {
    const order = await this.db.order.findUnique({ where: { stripePaymentIntentId: paymentIntentId } });
    if (!order || order.paymentStatus !== "AUTHORIZED") return;
    await this.db.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "CANCELLED" } });
      await recordOrderEvent(tx, { orderId: order.id, type: "PAYMENT_CANCELLED", actor: "SYSTEM", data: { reason: "hold-expired" } });
    });
  }

  /**
   * The order won't be handed over (refused, cancelled, expired): release
   * the card hold, or close the payment page. Call after the order change
   * committed. Reads the payment state fresh: the authorization webhook may
   * have landed between the caller's read and its write. Never throws — a
   * provider error is logged (Stripe releases uncaptured holds by itself
   * after ~7 days anyway).
   */
  async releaseHold({ id }: Pick<Order, "id">): Promise<void> {
    const order: HoldOrder | null = await this.db.order.findUnique({
      where: { id },
      select: { id: true, paymentMethod: true, paymentStatus: true, stripePaymentIntentId: true, stripeCheckoutSessionId: true, stripeAccountId: true },
    });
    if (!order || order.paymentMethod !== "ONLINE") return;
    try {
      if (order.paymentStatus === "AUTHORIZED" && order.stripePaymentIntentId) {
        await this.gateway.cancel(order.stripePaymentIntentId, order.stripeAccountId);
        await this.db.$transaction(async (tx) => {
          await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "CANCELLED" } });
          await recordOrderEvent(tx, { orderId: order.id, type: "PAYMENT_CANCELLED", actor: "SYSTEM" });
        });
      } else if (order.paymentStatus === "PENDING") {
        if (order.stripeCheckoutSessionId) await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId, order.stripeAccountId);
        await this.db.order.update({ where: { id: order.id }, data: { paymentStatus: "CANCELLED" } });
      }
    } catch (error) {
      this.logger.error(`Order ${order.id}: card hold not released: ${(error as Error).message}`);
    }
  }

  /** A card order whose authorization is still live: handing it over charges the card. */
  hasCapturableHold(order: Pick<Order, "paymentMethod" | "paymentStatus" | "stripePaymentIntentId">): boolean {
    return order.paymentMethod === "ONLINE" && order.paymentStatus === "AUTHORIZED" && Boolean(order.stripePaymentIntentId);
  }

  /**
   * At handover: charges what was actually handed over (never more than the
   * hold), keeping the platform's commission when the payment goes to the
   * shop's account. Null when there was nothing to capture (paid at the
   * counter: on-site order, or the hold expired).
   */
  async captureForHandover(
    order: HoldOrder & Pick<Order, "authorizedAmountCents" | "platformFeePercent">,
    amountDue: number
  ): Promise<HandoverCapture | null> {
    if (!this.hasCapturableHold(order) || !order.stripePaymentIntentId) return null;
    const amountCents = Math.min(toCents(amountDue), order.authorizedAmountCents ?? toCents(amountDue));
    // The commission exists only on a payment made on the shop's account, at
    // the rate in force when the order was placed (current rate for orders
    // placed before the rate was recorded).
    const feePercent = order.platformFeePercent ?? (await this.platformRules.get()).commissionPercent;
    const feeCents = order.stripeAccountId ? platformFeeCents(amountCents, feePercent) : null;
    try {
      await this.gateway.capture(order.stripePaymentIntentId, order.stripeAccountId, amountCents, feeCents);
    } catch (error) {
      this.logger.error(`Order ${order.id}: capture failed: ${(error as Error).message}`);
      throw AppError.conflict("PAYMENT_CAPTURE_FAILED", "Le paiement par carte n'a pas pu être encaissé : faites régler la commande sur place, puis réessayez.");
    }
    return { capturedCents: amountCents, platformFeeCents: feeCents };
  }

  // ── Stripe Connect: the shop's own Stripe account ──

  /**
   * The Stripe account a card order of this shop is made on, re-read from
   * Stripe at checkout (capabilities can be paused at any time). Throws
   * unless card payments AND payouts are active.
   */
  async accountForCheckout(shopId: string): Promise<string> {
    const shop = await this.db.shop.findUniqueOrThrow({ where: { id: shopId }, select: { stripeAccountId: true } });
    const unavailable = AppError.badRequest("SHOP_CARD_PAYMENT_UNAVAILABLE", "Cette épicerie n'accepte pas encore le paiement par carte : réglez sur place au retrait.");
    if (!shop.stripeAccountId) throw unavailable;
    const accountId = shop.stripeAccountId;
    const status = await this.providerCall(() => this.syncShopAccount(shopId, accountId));
    if (status !== "ENABLED") throw unavailable;
    return accountId;
  }

  /** Whether a shop (by slug) offers card payment — the last synced status, for the checkout page. */
  async isCardPaymentEnabledForShop(slug: string): Promise<boolean> {
    if (!this.gateway.isEnabled()) return false;
    const shop = await this.db.shop.findFirst({ where: { slug, ...LISTED_SHOP }, select: { stripeAccountStatus: true } });
    return shop?.stripeAccountStatus === "ENABLED";
  }

  /** The shop's Stripe account as last synced (no Stripe call). */
  async getShopPayouts(shopId: string, canManage: boolean): Promise<MerchantPayoutsResponse> {
    const shop = await this.db.shop.findUniqueOrThrow({
      where: { id: shopId },
      select: { stripeAccountId: true, stripeAccountStatus: true, stripeAccountSnapshot: true, stripeAccountSyncedAt: true },
    });
    const snapshot = shop.stripeAccountId ? (shop.stripeAccountSnapshot as unknown as ConnectedAccountSnapshot | null) : null;
    return {
      cardPaymentEnabled: this.gateway.isEnabled(),
      status: shop.stripeAccountId ? shop.stripeAccountStatus : "NOT_CONNECTED",
      commissionPercent: (await this.platformRules.get()).commissionPercent,
      canManage,
      capabilities: snapshot ? { cardPayments: snapshot.capabilities.cardPayments, transfers: snapshot.capabilities.transfers, payouts: snapshot.payoutsEnabled } : null,
      requirements: {
        currentlyDue: toStripeRequirements(snapshot?.requirements.currentlyDue ?? []),
        pastDue: toStripeRequirements(snapshot?.requirements.pastDue ?? []),
        pendingVerification: toStripeRequirements(snapshot?.requirements.pendingVerification ?? []),
        eventuallyDue: toStripeRequirements(snapshot?.requirements.eventuallyDue ?? []),
      },
      disabledReason: disabledReasonLabel(snapshot?.disabledReason ?? null),
      syncedAt: shop.stripeAccountSyncedAt?.toISOString() ?? null,
    };
  }

  /** "Actualiser le statut": re-reads the account from Stripe, then returns it. */
  async syncShopPayouts(shopId: string, canManage: boolean): Promise<MerchantPayoutsResponse> {
    const shop = await this.db.shop.findUniqueOrThrow({ where: { id: shopId }, select: { stripeAccountId: true } });
    const accountId = shop.stripeAccountId;
    if (this.gateway.isEnabled() && accountId) await this.providerCall(() => this.syncShopAccount(shopId, accountId));
    return this.getShopPayouts(shopId, canManage);
  }

  /** `account.updated` (or any manual sync by account id): unknown accounts are ignored. */
  async syncAccountById(accountId: string): Promise<void> {
    if (!accountId) return;
    const shop = await this.db.shop.findUnique({ where: { stripeAccountId: accountId }, select: { id: true } });
    if (shop) await this.syncShopAccount(shop.id, accountId);
  }

  /**
   * Reads the account from Stripe and stores the derived status plus the
   * snapshot it came from (requirement keys only — no personal values).
   */
  private async syncShopAccount(shopId: string, accountId: string): Promise<StripeAccountStatusDto> {
    const snapshot = await this.gateway.getConnectedAccount(accountId);
    const status = deriveStripeAccountStatus(snapshot);
    await this.db.shop.update({
      where: { id: shopId },
      data: { stripeAccountStatus: status, stripeAccountSnapshot: snapshot as unknown as Prisma.InputJsonValue, stripeAccountSyncedAt: new Date() },
    });
    return status;
  }

  /**
   * Stripe-hosted onboarding — to start it, resume it, or provide what
   * Stripe asks later. Opens the shop's account on first use: one account
   * per shop (conditional write + idempotent creation).
   */
  async createShopOnboardingLink(shopId: string, userId: string, urls: { refreshUrl: string; returnUrl: string }): Promise<string> {
    if (!this.gateway.isEnabled()) throw AppError.conflict("PAYMENTS_DISABLED", "Le paiement par carte n'est pas encore activé sur 42 Markets.");
    const shop = await this.db.shop.findUniqueOrThrow({ where: { id: shopId }, select: { name: true, stripeAccountId: true } });
    let accountId = shop.stripeAccountId;
    if (!accountId) {
      // The owner opening the account is Stripe's contact for it.
      const { email } = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
      const created = await this.providerCall(() => this.gateway.createConnectedAccount({ shopId, shopName: shop.name, contactEmail: email }));
      await this.db.shop.updateMany({ where: { id: shopId, stripeAccountId: null }, data: { stripeAccountId: created, stripeAccountStatus: "ONBOARDING_REQUIRED" } });
      // A concurrent request may have linked first: always use what is stored.
      accountId = (await this.db.shop.findUniqueOrThrow({ where: { id: shopId }, select: { stripeAccountId: true } })).stripeAccountId ?? created;
    }
    const id = accountId;
    return this.providerCall(() => this.gateway.createOnboardingLink(id, urls));
  }

  private async providerCall<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof AppError) throw error;
      this.logger.error(`Stripe Connect call failed: ${(error as Error).message}`);
      throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Stripe ne répond pas pour le moment : réessayez dans quelques instants.");
    }
  }

  /** The still-open payment page of an order awaiting payment. */
  /**
   * The customer is back from the payment page: confirms the order from what
   * Stripe says about the page, without waiting for the webhook (which may be
   * late or, in development, not forwarded). Same conditional confirmation as
   * the webhook, so whichever comes second is a no-op. Never throws: Stripe
   * being unreachable just leaves the order to the webhook.
   */
  async syncCheckout(order: Pick<Order, "reference" | "status" | "stripeCheckoutSessionId" | "stripeAccountId">): Promise<void> {
    if (order.status !== "AWAITING_PAYMENT" || !order.stripeCheckoutSessionId || !this.gateway.isEnabled()) return;
    try {
      const paymentIntentId = await this.gateway.getCompletedCheckoutPayment(order.stripeCheckoutSessionId, order.stripeAccountId);
      if (paymentIntentId) await this.confirmAuthorization(order.stripeCheckoutSessionId, paymentIntentId);
    } catch (error) {
      this.logger.warn(`Order ${order.reference}: payment not synced on return: ${(error as Error).message}`);
    }
  }

  async resumeUrl(order: Pick<Order, "status" | "stripeCheckoutSessionId" | "stripeAccountId">): Promise<string> {
    const closed = AppError.conflict("PAYMENT_SESSION_CLOSED", "Cette page de paiement n'est plus disponible : la commande va être annulée, vous pouvez repasser commande.");
    if (order.status !== "AWAITING_PAYMENT" || !order.stripeCheckoutSessionId || !this.gateway.isEnabled()) throw closed;
    const url = await this.gateway.getOpenCheckoutUrl(order.stripeCheckoutSessionId, order.stripeAccountId);
    if (!url) throw closed;
    return url;
  }

  private async safeCancel(paymentIntentId: string, accountId: string | null): Promise<void> {
    try {
      await this.gateway.cancel(paymentIntentId, accountId);
    } catch (error) {
      this.logger.error(`Payment ${paymentIntentId}: hold not released: ${(error as Error).message}`);
    }
  }
}

import { Injectable, Logger } from "@nestjs/common";
import type { Order } from "@42markets/db";

import { AppError } from "../common/app-error.js";
import { OrderNotifier } from "../notifications/order-notifier.js";
import { recordOrderEvent, releaseStock } from "../orders/order-events.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { type PaymentWebhookEvent, PaymentGateway } from "./payment-gateway.js";

type HoldOrder = Pick<Order, "id" | "paymentMethod" | "paymentStatus" | "stripePaymentIntentId" | "stripeCheckoutSessionId">;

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
    private readonly notifier: OrderNotifier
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
    if (!(await this.gateway.isAuthorized(paymentIntentId))) {
      this.logger.warn(`Order ${order.reference}: checkout completed but payment ${paymentIntentId} is not capturable`);
      return;
    }
    const confirmed = await this.db.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "AWAITING_PAYMENT" },
        data: { status: "PREPARING", paymentStatus: "AUTHORIZED", stripePaymentIntentId: paymentIntentId },
      });
      if (updated.count === 0) return false;
      await recordOrderEvent(tx, { orderId: order.id, type: "PAYMENT_AUTHORIZED", actor: "SYSTEM", data: { amountCents: order.authorizedAmountCents } });
      return true;
    });
    if (!confirmed) {
      // The order was cancelled in the meantime (e.g. by the customer): don't keep the money on hold.
      await this.safeCancel(paymentIntentId);
      return;
    }
    await this.notifier.notifyShop(order, "placed");
  }

  private async releaseLateAuthorization(order: Pick<Order, "id" | "reference" | "stripePaymentIntentId">, paymentIntentId: string): Promise<void> {
    if (order.stripePaymentIntentId === paymentIntentId) return; // already handled (event replayed)
    await this.safeCancel(paymentIntentId);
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
    if (cancelled && "orderId" in where && order.stripeCheckoutSessionId) await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId);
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
      select: { id: true, paymentMethod: true, paymentStatus: true, stripePaymentIntentId: true, stripeCheckoutSessionId: true },
    });
    if (!order || order.paymentMethod !== "ONLINE") return;
    try {
      if (order.paymentStatus === "AUTHORIZED" && order.stripePaymentIntentId) {
        await this.gateway.cancel(order.stripePaymentIntentId);
        await this.db.$transaction(async (tx) => {
          await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "CANCELLED" } });
          await recordOrderEvent(tx, { orderId: order.id, type: "PAYMENT_CANCELLED", actor: "SYSTEM" });
        });
      } else if (order.paymentStatus === "PENDING") {
        if (order.stripeCheckoutSessionId) await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId);
        await this.db.order.update({ where: { id: order.id }, data: { paymentStatus: "CANCELLED" } });
      }
    } catch (error) {
      this.logger.error(`Order ${order.id}: card hold not released: ${(error as Error).message}`);
    }
  }

  /**
   * At handover: charges what was actually handed over (never more than the
   * hold). Returns the captured cents, or null when there was nothing to
   * capture (paid at the counter: on-site order, or the hold expired).
   */
  /** A card order whose authorization is still live: handing it over charges the card. */
  hasCapturableHold(order: Pick<Order, "paymentMethod" | "paymentStatus" | "stripePaymentIntentId">): boolean {
    return order.paymentMethod === "ONLINE" && order.paymentStatus === "AUTHORIZED" && Boolean(order.stripePaymentIntentId);
  }

  async captureForHandover(order: HoldOrder & { authorizedAmountCents: number | null }, amountDue: number): Promise<number | null> {
    if (!this.hasCapturableHold(order) || !order.stripePaymentIntentId) return null;
    const amountCents = Math.min(toCents(amountDue), order.authorizedAmountCents ?? toCents(amountDue));
    try {
      await this.gateway.capture(order.stripePaymentIntentId, amountCents);
    } catch (error) {
      this.logger.error(`Order ${order.id}: capture failed: ${(error as Error).message}`);
      throw AppError.conflict("PAYMENT_CAPTURE_FAILED", "Le paiement par carte n'a pas pu être encaissé : faites régler la commande sur place, puis réessayez.");
    }
    return amountCents;
  }

  /** The still-open payment page of an order awaiting payment. */
  async resumeUrl(order: Pick<Order, "status" | "stripeCheckoutSessionId">): Promise<string> {
    const closed = AppError.conflict("PAYMENT_SESSION_CLOSED", "Cette page de paiement n'est plus disponible : la commande va être annulée, vous pouvez repasser commande.");
    if (order.status !== "AWAITING_PAYMENT" || !order.stripeCheckoutSessionId || !this.gateway.isEnabled()) throw closed;
    const url = await this.gateway.getOpenCheckoutUrl(order.stripeCheckoutSessionId);
    if (!url) throw closed;
    return url;
  }

  private async safeCancel(paymentIntentId: string): Promise<void> {
    try {
      await this.gateway.cancel(paymentIntentId);
    } catch (error) {
      this.logger.error(`Payment ${paymentIntentId}: hold not released: ${(error as Error).message}`);
    }
  }
}

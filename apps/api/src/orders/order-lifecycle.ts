import { Injectable, Logger } from "@nestjs/common";
import { CHECKOUT_SESSION_TTL_MINUTES, ORDER_EXPIRY_GRACE_HOURS, PICKUP_REMINDER_LEAD_MINUTES } from "@42markets/contracts";

import { AppError } from "../common/app-error.js";
import { OrderNotifier } from "../notifications/order-notifier.js";
import { PaymentsService } from "../payments/payments.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

// The event/stock helpers live in order-events.ts (no Nest dependency, so
// the payments module can use them without an import cycle).
export { canCustomerCancel, recordOrderEvent, releaseStock } from "./order-events.js";
import { recordOrderEvent, releaseStock } from "./order-events.js";

const OPEN_STATUSES = ["PREPARING", "READY"] as const;
const EXPIRY_BATCH = 200;
/** Extra wait after the payment page expired, before the sweep cancels an unpaid order itself (the webhook usually does first). */
const UNPAID_GRACE_MINUTES = 30;

@Injectable()
export class OrderLifecycleService {
  private readonly logger = new Logger(OrderLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: OrderNotifier,
    private readonly payments: PaymentsService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async cancelByCustomer(userId: string, orderId: string): Promise<void> {
    const order = await this.db.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || order.userId !== userId) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");

    await this.db.$transaction(async (tx) => {
      // Conditional: if the shop started preparing it in the meantime, nothing changes.
      const cancelled = await tx.order.updateMany({
        where: { id: order.id, OR: [{ status: "PREPARING", preparationStartedAt: null }, { status: "AWAITING_PAYMENT" }] },
        data: { status: "CANCELLED", cancelledBy: "CUSTOMER", cancelledAt: new Date() },
      });
      if (cancelled.count === 0) {
        throw AppError.conflict("ORDER_NOT_CANCELLABLE", "L'épicerie a déjà commencé à préparer cette commande : contactez-la directement pour l'annuler.");
      }
      await releaseStock(tx, order.shopId, order.items);
      await recordOrderEvent(tx, { orderId: order.id, type: "CANCELLED_BY_CUSTOMER", actor: "CUSTOMER", actorUserId: userId });
    });
    // Read after commit: the card may have been authorized (order shown to the shop) after our first read.
    const fresh = await this.db.order.findUniqueOrThrow({ where: { id: order.id }, select: { paymentMethod: true, paymentStatus: true } });
    const shopWasTold = fresh.paymentMethod !== "ONLINE" || fresh.paymentStatus === "AUTHORIZED";
    await this.payments.releaseHold(order);
    // An unpaid card order was never shown to the shop: nothing to tell it.
    if (shopWasTold) await this.notifier.notifyShop(order, "cancelled-by-customer");
  }

  /**
   * Card orders whose payment page was abandoned (no webhook ever came, or
   * it was lost): cancelled and their stock released some time after the
   * page itself expired. Run by apps/worker with the other sweeps.
   */
  async expireUnpaid(now: Date, scope: { shopId?: string } = {}): Promise<number> {
    const cutoff = new Date(now.getTime() - (CHECKOUT_SESSION_TTL_MINUTES + UNPAID_GRACE_MINUTES) * 60_000);
    const stale = await this.db.order.findMany({
      where: { status: "AWAITING_PAYMENT", createdAt: { lt: cutoff }, ...(scope.shopId ? { shopId: scope.shopId } : {}) },
      select: { id: true },
      take: EXPIRY_BATCH,
    });
    let cancelled = 0;
    for (const order of stale) {
      if (await this.payments.cancelUnpaidOrder({ orderId: order.id }, "FAILED")) cancelled += 1;
    }
    if (cancelled > 0) this.logger.log(`Cancelled ${cancelled} unpaid card order(s)`);
    return cancelled;
  }

  /**
   * Cancels open orders whose pickup window ended more than
   * ORDER_EXPIRY_GRACE_HOURS ago (never collected, or never prepared) and
   * puts their units back on the shelf. Idempotent and race-safe — run by
   * apps/worker on a schedule. Returns how many orders it expired.
   * `scope.shopId` limits the sweep to one shop (tests).
   */
  async expireOverdue(now: Date, scope: { shopId?: string } = {}): Promise<number> {
    const cutoff = new Date(now.getTime() - ORDER_EXPIRY_GRACE_HOURS * 3_600_000);
    const overdue = await this.db.order.findMany({
      where: { status: { in: [...OPEN_STATUSES] }, pickupEndAt: { lt: cutoff }, ...(scope.shopId ? { shopId: scope.shopId } : {}) },
      include: { items: true },
      orderBy: { pickupEndAt: "asc" },
      take: EXPIRY_BATCH,
    });

    let expired = 0;
    for (const order of overdue) {
      const done = await this.db.$transaction(async (tx) => {
        const updated = await tx.order.updateMany({
          where: { id: order.id, status: { in: [...OPEN_STATUSES] } },
          data: { status: "CANCELLED", cancelledBy: "SYSTEM", cancelledAt: now },
        });
        if (updated.count === 0) return false;
        await releaseStock(tx, order.shopId, order.items);
        await recordOrderEvent(tx, { orderId: order.id, type: "EXPIRED", actor: "SYSTEM", data: { previousStatus: order.status } });
        await this.notifier.recordInApp(tx, order, "expired");
        return true;
      });
      if (!done) continue;
      expired += 1;
      await this.payments.releaseHold(order);
      await this.notifier.email(order, "expired");
    }
    if (expired > 0) this.logger.log(`Expired ${expired} uncollected order(s)`);
    return expired;
  }

  /**
   * "Your order closes soon": one reminder (in-app + e-mail) per READY order
   * whose pickup window ends within PICKUP_REMINDER_LEAD_MINUTES. Orders that
   * became ready inside that last stretch are skipped — the "ready" notice
   * just told the customer. The PICKUP_REMINDER_SENT event makes it once per
   * order, whatever the number of sweeps. Returns how many went out.
   */
  async sendPickupReminders(now: Date, scope: { shopId?: string } = {}): Promise<number> {
    const leadMs = PICKUP_REMINDER_LEAD_MINUTES * 60_000;
    const due = await this.db.order.findMany({
      where: {
        status: "READY",
        pickupEndAt: { gt: now, lte: new Date(now.getTime() + leadMs) },
        events: { none: { type: "PICKUP_REMINDER_SENT" } },
        ...(scope.shopId ? { shopId: scope.shopId } : {}),
      },
      include: { events: { where: { type: "READY" }, select: { createdAt: true } } },
      take: EXPIRY_BATCH,
    });

    let sent = 0;
    for (const order of due) {
      const readyAt = order.events[0]?.createdAt;
      if (readyAt && readyAt.getTime() > order.pickupEndAt.getTime() - leadMs) continue;
      await this.db.$transaction(async (tx) => {
        await recordOrderEvent(tx, { orderId: order.id, type: "PICKUP_REMINDER_SENT", actor: "SYSTEM" });
        await this.notifier.recordInApp(tx, order, "reminder");
      });
      sent += 1;
      await this.notifier.email(order, "reminder");
    }
    if (sent > 0) this.logger.log(`Sent ${sent} pickup reminder(s)`);
    return sent;
  }
}

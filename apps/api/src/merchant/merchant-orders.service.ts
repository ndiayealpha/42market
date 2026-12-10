import { timingSafeEqual } from "node:crypto";
import { Injectable } from "@nestjs/common";
import {
  nextCursorOf,
  type MerchantActivityResponse,
  type MerchantAlertTestResult,
  type MerchantOrderDto,
  type MerchantOrderFilterDto,
  type MerchantOrdersPageResponse,
  type MerchantOrdersQuery,
  type MerchantOrderSlotDto,
  type MerchantOrderStateDto,
  type MerchantOrderStatusDto,
  type MerchantPickupCheckRequest,
  type MerchantStatsResponse,
  type UpdateMerchantOrderItemRequest,
  type UpdateMerchantOrderRequest,
} from "@42markets/contracts";
import type { Order, OrderItem, OrderRefusalReason, Prisma } from "@42markets/db";

import { AppError } from "../common/app-error.js";
import { parisDate, parisInstant } from "../common/paris-time.js";
import { OrderNotifier } from "../notifications/order-notifier.js";
import { type HandoverCapture, PaymentsService } from "../payments/payments.service.js";
import { recordOrderEvent, releaseStock } from "../orders/order-lifecycle.js";
import { isAcceptanceExpiry } from "../orders/order-acceptance.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { type UploadedFileLike, UploadsService } from "../storage/uploads.service.js";
import type { ShopAccess } from "./shop-access.js";

/** Wrong pickup codes allowed per order in PIN_WINDOW_MINUTES before the counter is locked out. */
const MAX_PIN_ATTEMPTS = 5;
const PIN_WINDOW_MINUTES = 15;

function pinMatches(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** An order still waiting this close to its pickup is flagged "urgent" on the board. */
const URGENT_WITHIN_MINUTES = 30;

/** Everything a merchant order DTO is built from: lines, customer name, and the READY / COMPLETED events (when, by whom). */
const ORDER_INCLUDE = {
  items: { orderBy: { name: "asc" } },
  user: { select: { firstName: true, lastName: true } },
  events: {
    where: { type: { in: ["READY", "COMPLETED"] } },
    select: { type: true, createdAt: true, actorUser: { select: { firstName: true } } },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

/** "Retraits urgents" of the filters panel: open orders due within this many minutes (or already late). */
const URGENT_SLOT_MINUTES = 60;

const REFUSAL_TO_DB: Record<"produits-manquants" | "rupture-stock" | "boutique-fermee", OrderRefusalReason> = {
  "produits-manquants": "PRODUITS_MANQUANTS",
  "rupture-stock": "RUPTURE_STOCK",
  "boutique-fermee": "BOUTIQUE_FERMEE",
};

/** Polls overlap by this much (see `activity`), and never look further back than ACTIVITY_MAX_AGE_MS (a tab left asleep for hours). */
const ACTIVITY_OVERLAP_MS = 30_000;
const ACTIVITY_MAX_AGE_MS = 15 * 60_000;

/** Which orders each chip of the Commandes screen shows. */
const FILTER_WHERE: Record<MerchantOrderFilterDto, Prisma.OrderWhereInput> = {
  // A card order the customer hasn't paid yet doesn't exist for the shop.
  toutes: { status: { not: "AWAITING_PAYMENT" } },
  "a-preparer": { status: "PREPARING" },
  pret: { status: "READY" },
  termine: { status: { in: ["COMPLETED", "CANCELLED"] } },
};

/** Orders whose pickup starts on that Paris day. */
function dayWhere(dateIso: string): Prisma.OrderWhereInput {
  return { pickupStartAt: { gte: parisInstant(dateIso, "00:00"), lt: parisInstant(shiftDate(dateIso, 1), "00:00") } };
}

function slotWhere(slot: MerchantOrderSlotDto, now: Date): Prisma.OrderWhereInput {
  const today = parisDate(now).dateIso;
  switch (slot) {
    case "tous":
      return {};
    case "aujourdhui":
      return dayWhere(today);
    case "demain":
      return dayWhere(shiftDate(today, 1));
    case "urgent":
      return { status: { in: ["PREPARING", "READY"] }, pickupStartAt: { lte: new Date(now.getTime() + URGENT_SLOT_MINUTES * 60_000) } };
  }
}

const STATE_WHERE: Record<MerchantOrderStateDto, Prisma.OrderWhereInput> = {
  "a-accepter": { status: "PREPARING", acceptedAt: null, preparationStartedAt: null },
  "a-preparer": { status: "PREPARING" },
  "pret-photo": { status: "READY", packingPhotoUrl: { not: null } },
  incident: { OR: [{ items: { some: { isAvailable: false } } }, { status: "CANCELLED", cancelledBy: "MERCHANT" }] },
};

/** Open orders: the next pickup first. Closed or mixed lists: the most recent first. */
const FILTER_ORDER: Record<MerchantOrderFilterDto, Prisma.OrderOrderByWithRelationInput[]> = {
  toutes: [{ pickupStartAt: "desc" }],
  "a-preparer": [{ pickupStartAt: "asc" }],
  pret: [{ pickupStartAt: "asc" }],
  termine: [{ pickupStartAt: "desc" }],
};

/** "2026-12-04" + 1 → "2026-12-05" (calendar arithmetic, no time zone involved). */
function shiftDate(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** What the customer owes at handover: the articles actually handed over. */
function amountDue(items: Array<Pick<OrderItem, "unitPrice" | "quantity" | "isAvailable">>): number {
  return items.reduce((sum, item) => (item.isAvailable ? sum + item.unitPrice * item.quantity : sum), 0);
}

function roundCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function toMerchantStatus(order: Pick<Order, "status" | "preparationStartedAt" | "acceptedAt">): MerchantOrderStatusDto {
  switch (order.status) {
    // Never shown to the shop (filtered out everywhere); listed for exhaustiveness.
    case "AWAITING_PAYMENT":
    case "PREPARING":
      if (order.preparationStartedAt) return "en-preparation";
      return order.acceptedAt ? "a-preparer" : "a-accepter";
    case "READY":
      return "pret";
    case "COMPLETED":
      return "termine";
    case "CANCELLED":
      return "refuse";
  }
}

/**
 * Which merchant actions are valid from which state — anything else is a 409.
 * Starting a new order, or marking it ready, accepts it on the way.
 */
export function canTransition(from: MerchantOrderStatusDto, to: UpdateMerchantOrderRequest["status"]): boolean {
  switch (to) {
    case "a-preparer":
      return from === "a-accepter";
    case "en-preparation":
      return from === "a-accepter" || from === "a-preparer";
    case "pret":
      return from === "a-accepter" || from === "a-preparer" || from === "en-preparation";
    case "refuse":
      return from === "a-accepter" || from === "a-preparer" || from === "en-preparation";
    case "termine":
      return from === "pret";
  }
}

@Injectable()
export class MerchantOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: OrderNotifier,
    private readonly payments: PaymentsService,
    private readonly uploads: UploadsService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /** Sends the requesting member (only them) a test new-order alert. */
  sendTestAlert(access: ShopAccess, userId: string): Promise<MerchantAlertTestResult> {
    return this.notifier.sendShopTestAlert(userId, access.shopId);
  }

  /** One page of the shop's orders for a chip of the Commandes screen (see `FILTER_WHERE` / `FILTER_ORDER`). */
  async list(access: ShopAccess, query: MerchantOrdersQuery): Promise<MerchantOrdersPageResponse> {
    const search = query.q
      ? {
          OR: [
            { reference: { contains: query.q, mode: "insensitive" as const } },
            { user: { firstName: { contains: query.q, mode: "insensitive" as const } } },
            { user: { lastName: { contains: query.q, mode: "insensitive" as const } } },
          ],
        }
      : {};
    const now = new Date();
    // The chip and the search; then the panel's "créneau" and "statut" filters on top.
    const base: Prisma.OrderWhereInput[] = [{ shopId: access.shopId }, FILTER_WHERE[query.filtre], search];
    const states = query.etat.length > 0 ? [{ OR: query.etat.map((state) => STATE_WHERE[state]) }] : [];
    const where: Prisma.OrderWhereInput = { AND: [...base, slotWhere(query.creneau, now), ...states] };
    const countSlot = (slot: MerchantOrderSlotDto) => this.db.order.count({ where: { AND: [...base, slotWhere(slot, now)] } });
    const [orders, totalCount, tous, aujourdhui, demain, urgent] = await Promise.all([
      this.db.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: [...FILTER_ORDER[query.filtre], { id: "asc" }],
        skip: query.cursor,
        take: query.limit,
      }),
      this.db.order.count({ where }),
      countSlot("tous"),
      countSlot("aujourdhui"),
      countSlot("demain"),
      countSlot("urgent"),
    ]);
    return {
      orders: orders.map((order) => toMerchantOrderDto(order, now)),
      nextCursor: nextCursorOf(query.cursor, query.limit, totalCount),
      totalCount,
      slotCounts: { tous, aujourdhui, demain, urgent },
    };
  }

  /**
   * New orders and customer cancellations since `since` (polled by the open
   * back-office). The window starts ACTIVITY_OVERLAP_MS early: an event
   * whose transaction committed just after the previous poll is still
   * returned — the client drops ids it already showed.
   */
  async activity(access: ShopAccess, since: string | undefined): Promise<MerchantActivityResponse> {
    const until = new Date();
    if (!since) return { events: [], untilIso: until.toISOString() };
    const from = new Date(Math.max(new Date(since).getTime() - ACTIVITY_OVERLAP_MS, until.getTime() - ACTIVITY_MAX_AGE_MS));
    const events = await this.db.orderEvent.findMany({
      where: {
        createdAt: { gt: from, lte: until },
        order: { shopId: access.shopId },
        // A card order "arrives" when its payment is authorized, not when the customer opened the payment page;
        // its cancellation only matters to the shop if it ever saw the order.
        OR: [
          { type: "PLACED", order: { paymentMethod: "ONSITE" } },
          { type: "PAYMENT_AUTHORIZED" },
          { type: "CANCELLED_BY_CUSTOMER", order: { OR: [{ paymentMethod: "ONSITE" }, { events: { some: { type: "PAYMENT_AUTHORIZED" } } }] } },
          { type: "ACCEPTANCE_EXPIRED" },
        ],
      },
      include: { order: { select: { reference: true, isExpress: true, user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    return {
      events: events.map((event) => ({
        id: event.id,
        type: event.type === "CANCELLED_BY_CUSTOMER" || event.type === "ACCEPTANCE_EXPIRED" ? event.type : ("NEW_ORDER" as const),
        orderId: event.orderId,
        orderNumber: event.order.reference,
        customerName: `${event.order.user.firstName} ${event.order.user.lastName.charAt(0).toUpperCase()}.`,
        isExpress: event.order.isExpress,
        atIso: event.createdAt.toISOString(),
      })),
      untilIso: until.toISOString(),
    };
  }

  /**
   * The dashboard's figures, over every order of the shop. Revenue is
   * counted on the Paris day the order was handed over (its COMPLETED
   * event), for the articles actually handed over.
   */
  async stats(access: ShopAccess, now = new Date()): Promise<MerchantStatsResponse> {
    const byStatus = await this.db.order.groupBy({ by: ["status"], where: { shopId: access.shopId, status: { not: "AWAITING_PAYMENT" } }, _count: { _all: true } });
    const count = (status: Order["status"]) => byStatus.find((row) => row.status === status)?._count._all ?? 0;

    const today = parisDate(now).dateIso;
    const todayStart = parisInstant(today, "00:00");
    const yesterdayStart = parisInstant(shiftDate(today, -1), "00:00");
    const tomorrowStart = parisInstant(shiftDate(today, 1), "00:00");
    const completed = await this.db.orderEvent.findMany({
      where: { type: "COMPLETED", createdAt: { gte: yesterdayStart, lt: tomorrowStart }, order: { shopId: access.shopId, status: "COMPLETED" } },
      select: { createdAt: true, order: { select: { items: { select: { unitPrice: true, quantity: true, isAvailable: true } } } } },
    });
    let todayRevenue = 0;
    let yesterdayRevenue = 0;
    let completedToday = 0;
    for (const event of completed) {
      const amount = event.order.items.reduce((sum, item) => (item.isAvailable ? sum + item.unitPrice * item.quantity : sum), 0);
      if (event.createdAt >= todayStart) {
        todayRevenue += amount;
        completedToday += 1;
      } else {
        yesterdayRevenue += amount;
      }
    }

    const toAcceptCount = await this.db.order.count({ where: { shopId: access.shopId, ...STATE_WHERE["a-accepter"] } });

    const lowStockCount = await this.db.product.count({
      where: { shopId: access.shopId, isActive: true, stockQuantity: { gt: 0, lte: this.db.product.fields.lowStockThreshold } },
    });

    return {
      orderCounts: {
        toutes: byStatus.reduce((sum, row) => sum + row._count._all, 0),
        "a-preparer": count("PREPARING"),
        pret: count("READY"),
        termine: count("COMPLETED") + count("CANCELLED"),
      },
      toAcceptCount,
      revenue: {
        today: roundCents(todayRevenue),
        completedToday,
        averageBasket: completedToday === 0 ? 0 : roundCents(todayRevenue / completedToday),
        yesterday: roundCents(yesterdayRevenue),
        changePercent: yesterdayRevenue === 0 ? null : Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100),
      },
      lowStockCount,
    };
  }

  async get(access: ShopAccess, orderId: string): Promise<MerchantOrderDto> {
    return toMerchantOrderDto(await this.findOwned(access.shopId, orderId), new Date());
  }

  async update(access: ShopAccess, orderId: string, patch: UpdateMerchantOrderRequest): Promise<MerchantOrderDto> {
    const order = await this.findOwned(access.shopId, orderId);
    const from = toMerchantStatus(order);
    if (!canTransition(from, patch.status)) {
      throw AppError.conflict("INVALID_ORDER_TRANSITION", `Impossible de passer cette commande de « ${from} » à « ${patch.status} ».`);
    }
    if (patch.status === "termine") await this.checkPickupCode(access, order, patch.pin);
    // Card order with a live hold: the handover is claimed first (READY → COMPLETED, so neither the
    // expiry sweep nor a second click can touch it), then the card is charged — see after the transaction.
    const chargesCard = patch.status === "termine" && this.payments.hasCapturableHold(order);
    const member = await this.db.user.findUniqueOrThrow({ where: { id: access.userId }, select: { firstName: true } });
    const actor = { actor: "MERCHANT" as const, actorUserId: access.userId };

    await this.db.$transaction(async (tx) => {
      /**
       * Every write is conditional on the state just checked: a customer
       * cancelling (or the expiry sweep) in between turns this into a 409
       * instead of silently resurrecting the order.
       */
      const apply = async (where: Prisma.OrderWhereInput, data: Prisma.OrderUpdateManyMutationInput) => {
        const updated = await tx.order.updateMany({ where: { id: order.id, ...where }, data });
        if (updated.count === 0) throw AppError.conflict("ORDER_CHANGED", "Cette commande a changé entre-temps (annulée par le client ?). Rechargez la page.");
      };
      // Starting or finishing a new order accepts it too: recorded once, as its own event.
      const acceptedAt = order.acceptedAt ?? new Date();
      if (order.acceptedAt === null && patch.status !== "refuse") {
        await recordOrderEvent(tx, { orderId: order.id, type: "ACCEPTED", ...actor });
        if (patch.status !== "pret") await this.notifier.recordInApp(tx, order, "accepted");
      }
      switch (patch.status) {
        case "a-preparer":
          await apply({ status: "PREPARING", acceptedAt: null, preparationStartedAt: null }, { acceptedAt });
          break;
        case "en-preparation":
          await apply({ status: "PREPARING", preparationStartedAt: null }, { preparationStartedAt: new Date(), preparerFirstName: member.firstName, acceptedAt });
          await recordOrderEvent(tx, { orderId: order.id, type: "PREPARATION_STARTED", ...actor });
          break;
        case "pret": {
          const unpacked = order.items.filter((item) => item.isAvailable && !item.isPacked);
          if (unpacked.length > 0) {
            throw AppError.conflict("ORDER_NOT_PACKED", "Tous les articles disponibles doivent être emballés avant de marquer la commande prête.");
          }
          if (order.items.every((item) => !item.isAvailable)) {
            throw AppError.conflict("ORDER_EMPTY", "Aucun article n'est disponible : refusez la commande plutôt que de la marquer prête.");
          }
          await apply(
            { status: "PREPARING" },
            { status: "READY", acceptedAt, preparationStartedAt: order.preparationStartedAt ?? new Date(), preparerFirstName: order.preparerFirstName ?? member.firstName }
          );
          await recordOrderEvent(tx, { orderId: order.id, type: "READY", ...actor });
          await this.notifier.recordInApp(tx, order, "ready");
          break;
        }
        case "termine":
          // Collected at the counter, code checked — settled there, or by card (captured just after).
          await apply({ status: "READY" }, { status: "COMPLETED", isPaid: true });
          if (!chargesCard) await recordOrderEvent(tx, { orderId: order.id, type: "COMPLETED", ...actor });
          break;
        case "refuse":
          await apply(
            { status: "PREPARING" },
            { status: "CANCELLED", refusalReason: REFUSAL_TO_DB[patch.refusalReasonId], cancelledBy: "MERCHANT", cancelledAt: new Date() }
          );
          // Units were reserved at checkout: give them back to the shelf.
          await releaseStock(tx, access.shopId, order.items);
          await recordOrderEvent(tx, { orderId: order.id, type: "REFUSED", ...actor, data: { reason: patch.refusalReasonId } });
          await this.notifier.recordInApp(tx, { ...order, refusalReason: REFUSAL_TO_DB[patch.refusalReasonId] }, "refused");
          break;
      }
    });
    if (chargesCard) await this.captureClaimedHandover(order, actor);
    // After commit: the customer hears about it only once it really happened.
    // Accepted and started at once: "accepted" still goes out; marked ready at once: "ready" says it all.
    if (order.acceptedAt === null && (patch.status === "a-preparer" || patch.status === "en-preparation")) await this.notifier.email(order, "accepted");
    if (patch.status === "pret") await this.notifier.email(order, "ready");
    if (patch.status === "refuse") {
      await this.payments.releaseHold(order);
      await this.notifier.email({ ...order, refusalReason: REFUSAL_TO_DB[patch.refusalReasonId] }, "refused");
    }
    return this.get(access, orderId);
  }

  /**
   * Charges a card order whose handover was just claimed. On failure the
   * claim is undone (back to READY, unpaid) and the merchant is told to
   * collect payment at the counter; on success the capture and the handover
   * are recorded together.
   */
  private async captureClaimedHandover(order: OrderWithRelations, actor: { actor: "MERCHANT"; actorUserId: string }): Promise<void> {
    let capture: HandoverCapture | null;
    try {
      capture = await this.payments.captureForHandover(order, amountDue(order.items));
    } catch (error) {
      await this.db.order.updateMany({ where: { id: order.id, status: "COMPLETED", paymentStatus: "AUTHORIZED" }, data: { status: "READY", isPaid: false } });
      throw error;
    }
    await this.db.$transaction(async (tx) => {
      if (capture !== null) {
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "CAPTURED", capturedAmountCents: capture.capturedCents, platformFeeCents: capture.platformFeeCents } });
        await recordOrderEvent(tx, {
          orderId: order.id,
          type: "PAYMENT_CAPTURED",
          actor: "SYSTEM",
          data: { amountCents: capture.capturedCents, ...(capture.platformFeeCents !== null ? { platformFeeCents: capture.platformFeeCents } : {}) },
        });
      }
      await recordOrderEvent(tx, { orderId: order.id, type: "COMPLETED", ...actor });
    });
  }

  async updateItem(access: ShopAccess, orderId: string, itemId: string, patch: UpdateMerchantOrderItemRequest): Promise<MerchantOrderDto> {
    const order = await this.findOwned(access.shopId, orderId);
    if (order.status !== "PREPARING") {
      throw AppError.conflict("ORDER_NOT_EDITABLE", "Cette commande n'est plus en préparation.");
    }
    const item = order.items.find((candidate) => candidate.id === itemId);
    if (!item) throw AppError.notFound("ORDER_ITEM_NOT_FOUND", "Article introuvable.");

    await this.db.orderItem.update({
      where: { id: item.id },
      data: {
        ...(patch.isAvailable !== undefined ? { isAvailable: patch.isAvailable } : {}),
        // An unavailable article can't be packed.
        ...(patch.isPacked !== undefined ? { isPacked: patch.isPacked && (patch.isAvailable ?? item.isAvailable) } : {}),
        ...(patch.isAvailable === false ? { isPacked: false } : {}),
      },
    });
    return this.get(access, orderId);
  }

  /**
   * "Produits indisponibles" → "Informer le client": the selected articles
   * won't be handed over (nor charged), the customer is told which, and the
   * rest of the order goes on. Their units stay off the shelf — the shop
   * doesn't have them. Every article missing is a refusal, not this.
   */
  async markItemsUnavailable(access: ShopAccess, orderId: string, itemIds: string[]): Promise<MerchantOrderDto> {
    const order = await this.findOwned(access.shopId, orderId);
    if (order.status !== "PREPARING") throw AppError.conflict("ORDER_NOT_EDITABLE", "Cette commande n'est plus en préparation.");
    const selected = order.items.filter((item) => itemIds.includes(item.id));
    if (selected.length !== new Set(itemIds).size) throw AppError.notFound("ORDER_ITEM_NOT_FOUND", "Article introuvable.");
    const newlyMissing = selected.filter((item) => item.isAvailable);
    if (newlyMissing.length === 0) throw AppError.badRequest("NOTHING_TO_UPDATE", "Ces articles sont déjà signalés indisponibles.");
    if (order.items.every((item) => !item.isAvailable || itemIds.includes(item.id))) {
      throw AppError.conflict("ORDER_EMPTY", "Aucun article ne resterait disponible : refusez la commande plutôt.");
    }
    const names = newlyMissing.map((item) => item.name);
    await this.db.$transaction(async (tx) => {
      const updated = await tx.orderItem.updateMany({
        where: { id: { in: newlyMissing.map((item) => item.id) }, order: { status: "PREPARING" } },
        data: { isAvailable: false, isPacked: false },
      });
      if (updated.count !== newlyMissing.length) throw AppError.conflict("ORDER_CHANGED", "Cette commande a changé entre-temps (annulée par le client ?). Rechargez la page.");
      await recordOrderEvent(tx, { orderId: order.id, type: "ITEMS_UNAVAILABLE", actor: "MERCHANT", actorUserId: access.userId, data: { items: names } });
      await this.notifier.recordInApp(tx, { ...order, unavailableItemNames: names }, "items-unavailable");
    });
    await this.notifier.email({ ...order, unavailableItemNames: names }, "items-unavailable");
    return this.get(access, orderId);
  }

  /**
   * "Saisir le code de retrait": checks the customer's code before the
   * handover screen (the handover sends it again). For a given order, the
   * attempts count against that order's cap; without one, the code must
   * match exactly one of the shop's ready orders (the route is throttled).
   */
  async checkPickup(access: ShopAccess, body: MerchantPickupCheckRequest): Promise<MerchantOrderDto> {
    if (body.orderId) {
      const order = await this.findOwned(access.shopId, body.orderId);
      if (order.status !== "READY") throw AppError.conflict("ORDER_NOT_READY", "Cette commande n'est pas prête à être remise.");
      await this.checkPickupCode(access, order, body.pin);
      return toMerchantOrderDto(order, new Date());
    }
    const matches = await this.db.order.findMany({ where: { shopId: access.shopId, status: "READY" }, include: ORDER_INCLUDE });
    const found = matches.filter((order) => pinMatches(order.pin, body.pin));
    if (found.length === 0) {
      throw AppError.badRequest("PICKUP_CODE_INVALID", "Aucune commande prête ne correspond à ce code.", [{ field: "pin", message: "Code inconnu." }]);
    }
    if (found.length > 1) {
      throw AppError.conflict("PICKUP_CODE_AMBIGUOUS", "Plusieurs commandes prêtes ont ce code : sélectionnez celle du client dans la liste.");
    }
    return toMerchantOrderDto(found[0], new Date());
  }

  /** The optional photo of the packed order, while it's being prepared or waiting at the counter. */
  async setPackingPhoto(access: ShopAccess, orderId: string, file: UploadedFileLike | undefined): Promise<MerchantOrderDto> {
    const order = await this.findOwned(access.shopId, orderId);
    if (order.status !== "PREPARING" && order.status !== "READY") throw AppError.conflict("ORDER_NOT_EDITABLE", "Cette commande est déjà clôturée.");
    const { url } = await this.uploads.saveOrderPhoto(access.shopId, file);
    await this.db.order.update({ where: { id: order.id }, data: { packingPhotoUrl: url, packingPhotoAt: new Date() } });
    return this.get(access, orderId);
  }

  async removePackingPhoto(access: ShopAccess, orderId: string): Promise<MerchantOrderDto> {
    const order = await this.findOwned(access.shopId, orderId);
    if (order.status !== "PREPARING" && order.status !== "READY") throw AppError.conflict("ORDER_NOT_EDITABLE", "Cette commande est déjà clôturée.");
    await this.db.order.update({ where: { id: order.id }, data: { packingPhotoUrl: null, packingPhotoAt: null } });
    return this.get(access, orderId);
  }

  /**
   * The customer shows a 6-digit code (or its QR) at the counter: no code,
   * no handover. Failed attempts are logged on the order and capped, so the
   * code can't be guessed by trying them all.
   */
  private async checkPickupCode(access: ShopAccess, order: Order, pin: string): Promise<void> {
    const since = new Date(Date.now() - PIN_WINDOW_MINUTES * 60_000);
    const failures = await this.db.orderEvent.count({ where: { orderId: order.id, type: "PICKUP_PIN_REJECTED", createdAt: { gte: since } } });
    if (failures >= MAX_PIN_ATTEMPTS) {
      throw AppError.conflict("PICKUP_CODE_LOCKED", `Trop de codes erronés pour cette commande. Réessayez dans ${PIN_WINDOW_MINUTES} minutes.`);
    }
    if (pinMatches(order.pin, pin)) return;
    await recordOrderEvent(this.db, { orderId: order.id, type: "PICKUP_PIN_REJECTED", actor: "MERCHANT", actorUserId: access.userId });
    const left = MAX_PIN_ATTEMPTS - failures - 1;
    throw AppError.badRequest("PICKUP_CODE_INVALID", left > 0 ? `Code de retrait incorrect (${left} essai${left > 1 ? "s" : ""} restant${left > 1 ? "s" : ""}).` : "Code de retrait incorrect.", [
      { field: "pin", message: "Code incorrect." },
    ]);
  }

  /** Scoped by shop: an order id from another shop is simply "not found". */
  private async findOwned(shopId: string, orderId: string): Promise<OrderWithRelations> {
    const order = await this.db.order.findFirst({
      where: { id: orderId, shopId, status: { not: "AWAITING_PAYMENT" } },
      include: ORDER_INCLUDE,
    });
    if (!order) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    return order;
  }
}

export function toMerchantOrderDto(order: OrderWithRelations, now: Date): MerchantOrderDto {
  const status = toMerchantStatus(order);
  const minutesToPickup = (order.pickupStartAt.getTime() - now.getTime()) / 60_000;
  const refusal = order.refusalReason ? (order.refusalReason.toLowerCase().replaceAll("_", "-") as MerchantOrderDto["refusalReasonId"]) : null;
  // The latest of each (an order can only be marked ready / handed over once, but stay safe).
  const ready = order.events.findLast((event) => event.type === "READY");
  const completed = order.events.findLast((event) => event.type === "COMPLETED");
  return {
    id: order.id,
    number: order.reference,
    // First name + initial: enough for the counter, no full surname exposed to staff.
    customerName: `${order.user.firstName} ${order.user.lastName.charAt(0).toUpperCase()}.`,
    status,
    isUrgent: (status === "a-accepter" || status === "a-preparer" || status === "en-preparation") && (order.isExpress || minutesToPickup <= URGENT_WITHIN_MINUTES),
    pickupAtIso: order.pickupStartAt.toISOString(),
    receivedAtIso: order.createdAt.toISOString(),
    note: order.note,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      imageUrl: (item.image as { src?: string } | null)?.src ?? null,
      quantity: item.quantity,
      unitLabel: item.packagingLabel,
      unitPrice: item.unitPrice,
      isAvailable: item.isAvailable,
      isPacked: item.isPacked,
    })),
    refusalReasonId: refusal,
    cancelledBy: order.cancelledBy,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    readyAtIso: ready?.createdAt.toISOString() ?? null,
    closedAtIso: (completed?.createdAt ?? (order.status === "CANCELLED" ? order.cancelledAt : null))?.toISOString() ?? null,
    handedOverBy: completed?.actorUser?.firstName ?? null,
    packingPhotoUrl: order.packingPhotoUrl,
    packingPhotoAtIso: order.packingPhotoAt?.toISOString() ?? null,
    acceptanceDeadlineIso: status === "a-accepter" ? (order.acceptanceDeadlineAt?.toISOString() ?? null) : null,
    acceptanceExpired: isAcceptanceExpiry(order),
  };
}

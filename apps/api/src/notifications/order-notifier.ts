import { Injectable, Logger } from "@nestjs/common";
import type { Order, OrderRefusalReason, Prisma } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { MailerService } from "../auth/mailer.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { PushService } from "../push/push.service.js";

/**
 * What happened to a customer's order that they need to hear about. A
 * customer cancelling their own order is not one: they did it.
 */
export type OrderNotice = "ready" | "reminder" | "refused" | "expired" | "items-unavailable";

/** The in-app card each notice becomes — `type` is one of apps/web's `NotificationType`s. */
export const NOTIFICATION_TYPE_BY_NOTICE: Record<OrderNotice, "pickup-reminder" | "order-cancelled"> = {
  ready: "pickup-reminder",
  reminder: "pickup-reminder",
  refused: "order-cancelled",
  expired: "order-cancelled",
  // Same card as a pickup update: a bell and "Voir ma commande".
  "items-unavailable": "pickup-reminder",
};

type NoticeOrder = Pick<Order, "id" | "userId" | "reference" | "storeName" | "pickupEndAt" | "refusalReason" | "paymentMethod"> & {
  /** "items-unavailable" only: the articles the shop can't hand over. */
  unavailableItemNames?: string[];
};

const REFUSAL_LABELS: Record<OrderRefusalReason, string> = {
  PRODUITS_MANQUANTS: "des produits de votre commande manquent",
  RUPTURE_STOCK: "une rupture de stock",
  BOUTIQUE_FERMEE: "une fermeture exceptionnelle de l'épicerie",
};

const parisTime = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });

function orderPath(order: NoticeOrder): string {
  return `/main/commandes/${order.id}`;
}

interface NoticeContent {
  /** In-app card title, also the e-mail subject. */
  title: string;
  /** In-app card body. */
  description: string;
  /** E-mail body. */
  paragraphs: string[];
  ctaLabel: string;
}

function contentOf(order: NoticeOrder, notice: OrderNotice): NoticeContent {
  const closesAt = parisTime.format(order.pickupEndAt);
  // Card orders are charged at handover for what is handed over; a cancelled one releases the hold.
  const byCard = order.paymentMethod === "ONLINE";
  const nothingPaid = byCard ? "Rien n'a été débité : l'autorisation sur votre carte est annulée." : "Vous n'avez rien payé.";
  switch (notice) {
    case "ready":
      return {
        title: `Votre commande ${order.reference} est prête`,
        description: `${order.storeName} a préparé votre commande. Présentez votre QR code au comptoir.`,
        paragraphs: [
          `${order.storeName} a préparé votre commande ${order.reference} : elle vous attend jusqu'à ${closesAt}.`,
          byCard
            ? "Au comptoir, présentez votre QR code ou donnez votre code de retrait à 6 chiffres. Seuls les articles remis seront débités de votre carte."
            : "Au comptoir, présentez votre QR code ou donnez votre code de retrait à 6 chiffres. Vous réglez sur place.",
        ],
        ctaLabel: "Afficher mon code de retrait",
      };
    case "reminder":
      return {
        title: `Votre commande ${order.reference} vous attend jusqu'à ${closesAt}`,
        description: `Pensez à passer chez ${order.storeName} avant ${closesAt}.`,
        paragraphs: [
          `Petit rappel : votre commande ${order.reference} vous attend chez ${order.storeName} jusqu'à ${closesAt}.`,
          "Passé ce créneau, l'épicerie la garde encore un peu, puis la commande est annulée et les produits remis en rayon.",
        ],
        ctaLabel: "Voir ma commande",
      };
    case "refused": {
      const reason = order.refusalReason ? REFUSAL_LABELS[order.refusalReason] : null;
      return {
        title: `Votre commande ${order.reference} a été annulée par l'épicerie`,
        description: reason ? `${order.storeName} n'a pas pu la préparer : ${reason}. ${nothingPaid}` : `${order.storeName} n'a pas pu la préparer. ${nothingPaid}`,
        paragraphs: [
          reason
            ? `${order.storeName} ne peut pas préparer votre commande ${order.reference} : ${reason}.`
            : `${order.storeName} ne peut pas préparer votre commande ${order.reference}.`,
          byCard
            ? `${nothingPaid} Vous pouvez repasser commande chez cette épicerie ou une autre.`
            : "Vous n'avez rien payé : le règlement se fait au retrait. Vous pouvez repasser commande chez cette épicerie ou une autre.",
        ],
        ctaLabel: "Voir ma commande",
      };
    }
    case "items-unavailable": {
      const names = order.unavailableItemNames ?? [];
      const list = names.join(", ");
      const several = names.length > 1;
      const notCharged = byCard
        ? `${several ? "Ils ne seront pas débités" : "Il ne sera pas débité"} : seuls les articles remis sont prélevés sur votre carte.`
        : `${several ? "Ils ne vous seront pas facturés" : "Il ne vous sera pas facturé"} au retrait.`;
      return {
        title: `Commande ${order.reference} : ${several ? "des articles sont indisponibles" : "un article est indisponible"}`,
        description: `${order.storeName} n'a plus : ${list}. ${notCharged}`,
        paragraphs: [
          `${order.storeName} prépare votre commande ${order.reference}, mais ${several ? "ces articles sont indisponibles" : "cet article est indisponible"} : ${list}.`,
          `${notCharged} Le reste de votre commande est préparé comme prévu.`,
        ],
        ctaLabel: "Voir ma commande",
      };
    }
    case "expired":
      return {
        title: `Votre commande ${order.reference} a expiré`,
        description: `Elle n'a pas été retirée chez ${order.storeName} : elle est annulée et les produits ont été remis en rayon.`,
        paragraphs: [
          `Votre commande ${order.reference} n'a pas été retirée chez ${order.storeName} à temps : elle est annulée et les produits ont été remis en rayon.`,
          `${nothingPaid} Si c'est une erreur, contactez directement l'épicerie.`,
        ],
        ctaLabel: "Voir ma commande",
      };
  }
}

/**
 * Turns order transitions into what the customer sees: an in-app
 * notification (written in the caller's transaction, so it exists iff the
 * transition happened) and an e-mail (sent after commit, never failing the
 * transition). "Ready" and the reminder e-mails follow the customer's
 * `emailOnOrderReady` preference; a refusal or an expiry is always e-mailed —
 * the customer would otherwise travel for nothing.
 */
@Injectable()
export class OrderNotifier {
  private readonly logger = new Logger(OrderNotifier.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly push: PushService
  ) {}

  async recordInApp(tx: Prisma.TransactionClient, order: NoticeOrder, notice: OrderNotice): Promise<void> {
    const content = contentOf(order, notice);
    await tx.notification.create({
      data: {
        id: createId(),
        userId: order.userId,
        type: NOTIFICATION_TYPE_BY_NOTICE[notice],
        payload: {
          title: content.title,
          description: content.description,
          storeName: order.storeName,
          orderReference: order.reference,
          href: orderPath(order),
        },
      },
    });
  }

  /**
   * After commit: the e-mail (see the class doc for which ones are optional)
   * and a browser push for customers who turned web push on. Never throws:
   * a delivery problem is logged, the order change already happened.
   */
  async email(order: NoticeOrder, notice: OrderNotice): Promise<void> {
    await this.sendEmail(order, notice);
    const content = contentOf(order, notice);
    await this.push.notifyUser(order.userId, { title: content.title, body: content.description, url: orderPath(order), tag: `order-${order.id}` });
  }

  private async sendEmail(order: NoticeOrder, notice: OrderNotice): Promise<void> {
    try {
      const user = await this.prisma.client.user.findUnique({
        where: { id: order.userId },
        select: { email: true, firstName: true, isActive: true, deletedAt: true, emailOnOrderReady: true },
      });
      if (!user || !user.isActive || user.deletedAt) return;
      const optional = notice === "ready" || notice === "reminder";
      if (optional && !user.emailOnOrderReady) return;

      const content = contentOf(order, notice);
      await this.mailer.sendOrderNotice(user.email, content.title, {
        title: content.title,
        greetingName: user.firstName,
        paragraphs: content.paragraphs,
        cta: { label: content.ctaLabel, path: orderPath(order) },
      });
    } catch (error) {
      this.logger.warn(`Order ${order.reference}: "${notice}" e-mail not sent: ${(error as Error).message}`);
    }
  }

  /**
   * Tells the shop's owner and managers (by e-mail, and web push if they opted in) about a new order or a
   * customer cancellation — the back-office alerts live too, but only while
   * it is open. Never throws.
   */
  async notifyShop(order: ShopNoticeOrder, event: ShopNotice): Promise<void> {
    try {
      const [members, customer, items] = await Promise.all([
        this.prisma.client.shopMember.findMany({
          where: { shopId: order.shopId, role: { in: ["OWNER", "MANAGER"] }, user: { isActive: true, deletedAt: null } },
          select: { user: { select: { id: true, email: true, firstName: true } } },
        }),
        this.prisma.client.user.findUnique({ where: { id: order.userId }, select: { firstName: true, lastName: true } }),
        this.prisma.client.orderItem.findMany({ where: { orderId: order.id }, select: { quantity: true, unitPrice: true, isAvailable: true } }),
      ]);
      const customerName = customer ? `${customer.firstName} ${customer.lastName.charAt(0).toUpperCase()}.` : "Un client";
      const content = shopContentOf(order, event, customerName, items);
      for (const { user } of members) {
        await this.mailer.sendOrderNotice(user.email, content.title, {
          title: content.title,
          greetingName: user.firstName,
          paragraphs: content.paragraphs,
          cta: { label: content.ctaLabel, path: `/commercant/commandes/${order.id}` },
        });
      }
      await this.push.notifyUsers(
        members.map(({ user }) => user.id),
        { title: content.title, body: content.paragraphs[0], url: `/commercant/commandes/${order.id}`, tag: `shop-order-${order.id}` }
      );
    } catch (error) {
      this.logger.warn(`Order ${order.reference}: shop "${event}" e-mail not sent: ${(error as Error).message}`);
    }
  }
}

export type ShopNotice = "placed" | "cancelled-by-customer";

type ShopNoticeOrder = Pick<Order, "id" | "shopId" | "userId" | "reference" | "isExpress" | "pickupStartAt" | "pickupEndAt">;

const parisDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

function shopContentOf(
  order: ShopNoticeOrder,
  event: ShopNotice,
  customerName: string,
  items: Array<{ quantity: number; unitPrice: number; isAvailable: boolean }>
): NoticeContent {
  const window = `${parisDay.format(order.pickupStartAt)} entre ${parisTime.format(order.pickupStartAt)} et ${parisTime.format(order.pickupEndAt)}`;
  if (event === "placed") {
    const articles = items.reduce((sum, item) => sum + item.quantity, 0);
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    return {
      title: `Nouvelle commande ${order.reference}${order.isExpress ? " (express)" : ""}`,
      description: "",
      paragraphs: [
        `${customerName} a passé une commande de ${articles} article${articles > 1 ? "s" : ""} (${euros.format(total)}), à retirer ${order.isExpress ? "en express, " : ""}${window}.`,
        "Le stock est déjà réservé. Préparez-la depuis votre espace épicier, ou refusez-la si un produit manque.",
      ],
      ctaLabel: "Préparer la commande",
    };
  }
  return {
    title: `Commande ${order.reference} annulée par le client`,
    description: "",
    paragraphs: [
      `${customerName} a annulé sa commande ${order.reference} (retrait prévu ${window}) avant que vous ne commenciez à la préparer.`,
      "Les produits ont été remis en stock automatiquement : rien à faire de votre côté.",
    ],
    ctaLabel: "Voir la commande",
  };
}

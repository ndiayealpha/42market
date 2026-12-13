import { randomBytes } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";

import { MailerService } from "../auth/mailer.service.js";
import { PasswordService } from "../auth/password.service.js";
import { AppError } from "../common/app-error.js";
import { recordOrderEvent, releaseStock } from "../orders/order-events.js";
import { PaymentsService } from "../payments/payments.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

/** Never deliverable (`.invalid` is reserved), unique per user, frees the original address for a new signup. */
export function anonymizedEmail(userId: string): string {
  return `supprime-${userId}@compte-supprime.invalid`;
}

/**
 * RGPD erasure ("droit à l'effacement"). The `users` row is kept but
 * anonymized rather than deleted: orders reference it (RESTRICT) and a shop
 * must keep its sales records — they now point to "Compte supprimé" with no
 * name, e-mail, phone or note. Everything that only served the person
 * (sessions, tokens, cart, favorites, notifications) is deleted.
 */
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly mailer: MailerService,
    private readonly payments: PaymentsService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) throw AppError.unauthorized("SESSION_INVALID", "Session invalide ou expirée.");
    // Deleting stays confirmed by a password: a Google-only account creates one first.
    if (!user.hasPassword) {
      throw AppError.badRequest(
        "PASSWORD_NOT_SET",
        "Votre compte a été créé avec Google : créez d'abord un mot de passe via « Mot de passe oublié », puis confirmez la suppression avec celui-ci."
      );
    }
    if (!(await this.passwords.verify(user.passwordHash, password))) {
      throw AppError.badRequest("INVALID_PASSWORD", "Mot de passe incorrect.", [{ field: "password", message: "Mot de passe incorrect." }]);
    }

    // A shop can't be left without its owner — that's a hand-over, done with the team.
    const ownedShop = await this.db.shopMember.findFirst({ where: { userId, role: "OWNER" }, include: { shop: { select: { name: true } } } });
    if (ownedShop) {
      throw AppError.conflict(
        "ACCOUNT_OWNS_SHOP",
        `Vous êtes propriétaire de l'épicerie « ${ownedShop.shop.name} ». Contactez-nous pour la transférer ou la fermer avant de supprimer votre compte.`
      );
    }

    // An order the shop already started (or prepared) is waiting for this
    // person: they collect it, or the shop refuses it / it expires.
    const startedOrder = await this.db.order.findFirst({
      where: { userId, OR: [{ status: "READY" }, { status: "PREPARING", preparationStartedAt: { not: null } }] },
      select: { reference: true, storeName: true },
    });
    if (startedOrder) {
      throw AppError.conflict(
        "ACCOUNT_HAS_OPEN_ORDER",
        `Votre commande ${startedOrder.reference} est en cours de préparation chez ${startedOrder.storeName}. Retirez-la (ou attendez son annulation) avant de supprimer votre compte.`
      );
    }

    const now = new Date();
    const unusablePasswordHash = await this.passwords.hash(randomBytes(32).toString("base64url"));
    const pending = await this.db.order.findMany({
      where: { userId, OR: [{ status: "PREPARING", preparationStartedAt: null }, { status: "AWAITING_PAYMENT" }] },
      include: { items: true },
    });

    await this.db.$transaction(async (tx) => {
      // Orders nobody started yet: cancelled like the customer would, units back on the shelf.
      for (const order of pending) {
        const cancelled = await tx.order.updateMany({
          where: { id: order.id, status: order.status, preparationStartedAt: null },
          data: { status: "CANCELLED", cancelledBy: "CUSTOMER", cancelledAt: now },
        });
        if (cancelled.count === 0) throw AppError.conflict("ORDER_CHANGED", "Une de vos commandes vient de changer. Réessayez.");
        await releaseStock(tx, order.shopId, order.items);
        await recordOrderEvent(tx, { orderId: order.id, type: "CANCELLED_BY_CUSTOMER", actor: "CUSTOMER", actorUserId: userId, data: { reason: "account-deleted" } });
      }
      // Free text the customer wrote may identify them.
      await tx.order.updateMany({ where: { userId, note: { not: null } }, data: { note: null } });
      // Same for review comments; the star rating stays (anonymous) so the shop's average doesn't move.
      await tx.review.updateMany({ where: { userId, comment: { not: null } }, data: { comment: null } });
      // The user row is anonymized, not deleted, so onDelete: Cascade never fires: browser push endpoints go explicitly.
      await tx.pushSubscription.deleteMany({ where: { userId } });

      await tx.session.deleteMany({ where: { userId } });
      await tx.emailVerificationToken.deleteMany({ where: { userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId } });
      // Unlinked, so the same Google account can sign up afresh later.
      await tx.userIdentity.deleteMany({ where: { userId } });
      await tx.cart.deleteMany({ where: { userId } });
      await tx.favorite.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.shopMember.deleteMany({ where: { userId } });

      await tx.user.update({
        where: { id: userId },
        data: {
          email: anonymizedEmail(userId),
          firstName: "Compte",
          lastName: "supprimé",
          phoneCountryCode: null,
          phoneNumber: null,
          passwordHash: unusablePasswordHash,
          newsletterOptIn: false,
          emailOnOrderReady: false,
          webPushEnabled: false,
          emailVerified: false,
          emailVerifiedAt: null,
          isActive: false,
          deletedAt: now,
        },
      });
    });
    // Card holds of the cancelled orders: released (never charged).
    for (const order of pending) await this.payments.releaseHold(order);

    this.logger.log(`Account ${userId} deleted (anonymized)`);
    await this.mailer.sendAccountDeletedEmail(user.email, user.firstName);
  }

  /** RGPD access/portability: everything stored about the person, as JSON. */
  async exportData(userId: string): Promise<Record<string, unknown>> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: {
        orders: { include: { items: true }, orderBy: { createdAt: "desc" } },
        favorites: true,
        notifications: { orderBy: { createdAt: "desc" } },
        cart: true,
        shopMemberships: { include: { shop: { select: { name: true, slug: true } } } },
        sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, select: { createdAt: true, userAgent: true } },
        reviews: { include: { shop: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
        pushSubscriptions: { select: { createdAt: true, userAgent: true, lastUsedAt: true } },
        identities: { select: { provider: true, email: true, createdAt: true, lastLoginAt: true } },
      },
    });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Utilisateur introuvable.");

    return {
      exportedAt: new Date().toISOString(),
      account: {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phoneNumber,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt.toISOString(),
        passwordChangedAt: user.passwordChangedAt?.toISOString() ?? null,
        linkedSignIns: user.identities.map((identity) => ({
          provider: identity.provider,
          email: identity.email,
          linkedAt: identity.createdAt.toISOString(),
          lastLoginAt: identity.lastLoginAt.toISOString(),
        })),
      },
      preferences: { emailOnOrderReady: user.emailOnOrderReady, webPushEnabled: user.webPushEnabled, newsletterOptIn: user.newsletterOptIn },
      orders: user.orders.map((order) => ({
        reference: order.reference,
        storeName: order.storeName,
        status: order.status,
        createdAt: order.createdAt.toISOString(),
        pickupStart: order.pickupStartAt.toISOString(),
        pickupEnd: order.pickupEndAt.toISOString(),
        note: order.note,
        items: order.items.map((item) => ({ name: item.name, packagingLabel: item.packagingLabel, quantity: item.quantity, unitPrice: item.unitPrice, isAvailable: item.isAvailable })),
      })),
      cart: user.cart ? { storeName: user.cart.storeName, lines: user.cart.lines } : null,
      favorites: user.favorites.map((favorite) => ({ kind: favorite.kind, itemId: favorite.itemId, createdAt: favorite.createdAt.toISOString() })),
      notifications: user.notifications.map((notification) => ({ type: notification.type, payload: notification.payload, isRead: notification.isRead, createdAt: notification.createdAt.toISOString() })),
      shopMemberships: user.shopMemberships.map((membership) => ({ shop: membership.shop.name, role: membership.role })),
      activeSessions: user.sessions.map((session) => ({ createdAt: session.createdAt.toISOString(), device: session.userAgent })),
      reviews: user.reviews.map((review) => ({
        shop: review.shop.name,
        rating: review.rating,
        comment: review.comment,
        status: review.status,
        shopReply: review.merchantReply,
        createdAt: review.createdAt.toISOString(),
      })),
      pushDevices: user.pushSubscriptions.map((device) => ({ device: device.userAgent, createdAt: device.createdAt.toISOString(), lastUsedAt: device.lastUsedAt?.toISOString() ?? null })),
    };
  }
}

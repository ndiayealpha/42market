import { Injectable } from "@nestjs/common";
import {
  type AccountProfileResponse,
  type AccountSettingsResponse,
  type NotificationPreferencesDto,
  openingHoursSchema,
  type PersonalInfoDto,
  type updatePersonalInfoSchema,
} from "@42markets/contracts";
import type { z } from "zod";

import { AppError } from "../common/app-error.js";
import { parisDate, parisInstant } from "../common/paris-time.js";
import { PrismaService } from "../prisma/prisma.service.js";

function formatPhone(user: { phoneCountryCode: string | null; phoneNumber: string | null }): string | null {
  return user.phoneNumber ? `${user.phoneCountryCode ?? ""} ${user.phoneNumber}`.trim() : null;
}

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  async getSettings(userId: string): Promise<AccountSettingsResponse> {
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Utilisateur introuvable.");

    return {
      email: user.email,
      phone: formatPhone(user),
      isPhoneVerified: Boolean(user.phoneNumber),
      notificationPreferences: {
        emailOnOrderReady: user.emailOnOrderReady,
        webPushEnabled: user.webPushEnabled,
        terroirNewsletter: user.newsletterOptIn,
      },
      passwordChangedAtIso: user.passwordChangedAt?.toISOString() ?? null,
      favoriteStoreCount: await this.db.favorite.count({ where: { userId, kind: "STORE" } }),
    };
  }

  async getPersonalInfo(userId: string): Promise<PersonalInfoDto> {
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Utilisateur introuvable.");
    return { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: formatPhone(user), newsletterOptIn: user.newsletterOptIn };
  }

  async updatePersonalInfo(userId: string, input: z.output<typeof updatePersonalInfoSchema>): Promise<PersonalInfoDto> {
    await this.db.user.update({
      where: { id: userId },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        // Stored as typed (French numbers only), country code folded into the number.
        phoneCountryCode: null,
        phoneNumber: input.phone,
        newsletterOptIn: input.newsletterOptIn,
      },
    });
    return this.getPersonalInfo(userId);
  }

  async updateNotificationPreferences(userId: string, preferences: NotificationPreferencesDto): Promise<NotificationPreferencesDto> {
    const user = await this.db.user.update({
      where: { id: userId },
      data: {
        emailOnOrderReady: preferences.emailOnOrderReady,
        webPushEnabled: preferences.webPushEnabled,
        newsletterOptIn: preferences.terroirNewsletter,
      },
    });
    return {
      emailOnOrderReady: user.emailOnOrderReady,
      webPushEnabled: user.webPushEnabled,
      terroirNewsletter: user.newsletterOptIn,
    };
  }

  /**
   * The Profil page, from real rows only. Loyalty rule (documented, kept
   * simple): 1 point per euro of COMPLETED orders — the only orders a
   * customer actually collected and paid.
   */
  async getProfile(userId: string): Promise<AccountProfileResponse> {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { createdAt: true, emailVerified: true } });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Utilisateur introuvable.");

    const [ordersCount, favoritesCount, completedItems, originRows, shopCounts] = await Promise.all([
      this.db.order.count({ where: { userId } }),
      this.db.favorite.count({ where: { userId } }),
      this.db.orderItem.findMany({ where: { order: { userId, status: "COMPLETED" } }, select: { quantity: true, unitPrice: true } }),
      this.db.product.findMany({ where: { origin: { not: null }, orderItems: { some: { order: { userId, status: { not: "CANCELLED" } } } } }, select: { origin: true }, distinct: ["origin"] }),
      this.db.order.groupBy({ by: ["shopId"], where: { userId, status: { not: "CANCELLED" } }, _count: { _all: true }, _max: { createdAt: true } }),
    ]);

    const spent = completedItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const favorite = [...shopCounts].sort((a, b) => b._count._all - a._count._all || (b._max.createdAt?.getTime() ?? 0) - (a._max.createdAt?.getTime() ?? 0))[0];
    const shop = favorite ? await this.db.shop.findUnique({ where: { id: favorite.shopId } }) : null;

    return {
      memberSinceIso: user.createdAt.toISOString(),
      isVerified: user.emailVerified,
      stats: { ordersCount, favoritesCount, loyaltyPoints: Math.floor(spent) },
      orderedOrigins: originRows.flatMap((row) => (row.origin ? [row.origin] : [])),
      referenceStore: shop
        ? {
            slug: shop.slug,
            name: shop.name,
            address: [shop.street, [shop.postalCode, shop.city].filter(Boolean).join(" ")].filter(Boolean).join(", "),
            ...todayPickupWindow(shop.openingHours, new Date()),
          }
        : null,
    };
  }
}

/** Today's (Paris) opening window as ISO instants; nulls when closed today. */
export function todayPickupWindow(rawHours: unknown, now: Date): { pickupStartIso: string | null; pickupEndIso: string | null } {
  const hours = openingHoursSchema.safeParse(rawHours);
  const { dateIso, weekday } = parisDate(now);
  const today = hours.success ? hours.data[weekday] : undefined;
  if (!today) return { pickupStartIso: null, pickupEndIso: null };
  return { pickupStartIso: parisInstant(dateIso, today.open).toISOString(), pickupEndIso: parisInstant(dateIso, today.close).toISOString() };
}

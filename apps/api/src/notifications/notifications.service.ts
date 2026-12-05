import { Injectable } from "@nestjs/common";
import { nextCursorOf, type NotificationCategoryDto, type NotificationCategoryOrAllDto, type NotificationDto, type NotificationStatusFilterDto } from "@42markets/contracts";
import type { Prisma } from "@42markets/db";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";

// Matches apps/web's own page size (src/services/notifications.repository.ts).
const PAGE_SIZE = 8;

const CATEGORY_BY_TYPE: Record<string, NotificationCategoryDto> = {
  "new-arrival": "arrivages-stocks",
  "back-in-stock": "arrivages-stocks",
  "flash-sale": "ventes-flash",
  "recipe-inspiration": "recettes",
  "order-ready": "avis-epiceries",
  "loyalty-voucher": "avis-epiceries",
  "store-welcome": "avis-epiceries",
  "review-published": "avis-epiceries",
  "pickup-reminder": "avis-epiceries",
  "order-cancelled": "avis-epiceries",
};

/** The "zéro spam" average is taken over this many days. */
const AVERAGE_WINDOW_DAYS = 30;

const ALL_CATEGORIES = ["arrivages-stocks", "ventes-flash", "recettes", "avis-epiceries"] as const;

function typesOf(category: NotificationCategoryDto): string[] {
  return Object.entries(CATEGORY_BY_TYPE)
    .filter(([, value]) => value === category)
    .map(([type]) => type);
}

export interface NotificationsPage {
  notifications: NotificationDto[];
  nextCursor: number | null;
  totalCount: number;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  /** Filtered and paged by the database — a user's feed only grows. */
  async list(userId: string, status: NotificationStatusFilterDto, category: NotificationCategoryOrAllDto, cursor: number): Promise<NotificationsPage> {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(status === "unread" ? { isRead: false } : {}),
      ...(category !== "all" ? { type: { in: typesOf(category) } } : {}),
    };
    const [rows, totalCount] = await Promise.all([
      this.db.notification.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: cursor, take: PAGE_SIZE }),
      this.db.notification.count({ where }),
    ]);

    return {
      notifications: rows.map((notification) => ({
        id: notification.id,
        type: notification.type,
        payload: notification.payload as Record<string, unknown>,
        isRead: notification.isRead,
        createdAtIso: notification.createdAt.toISOString(),
      })),
      nextCursor: nextCursorOf(cursor, PAGE_SIZE, totalCount),
      totalCount,
    };
  }

  async counts(userId: string, status: NotificationStatusFilterDto) {
    const rows = await this.db.notification.groupBy({ by: ["type", "isRead"], where: { userId }, _count: { _all: true } });
    const inScope = rows.filter((row) => status === "all" || !row.isRead);
    const sum = (list: typeof rows) => list.reduce((total, row) => total + row._count._all, 0);

    const byCategory = ALL_CATEGORIES.map((category) => {
      const inCategory = inScope.filter((row) => CATEGORY_BY_TYPE[row.type] === category);
      return { category, total: sum(inCategory), unread: sum(inCategory.filter((row) => !row.isRead)) };
    });

    const since = new Date(Date.now() - AVERAGE_WINDOW_DAYS * 86_400_000);
    const recent = await this.db.notification.count({ where: { userId, createdAt: { gte: since } } });
    const averagePerDay = Math.round((recent / AVERAGE_WINDOW_DAYS) * 10) / 10;

    return { total: sum(inScope), unread: sum(rows.filter((row) => !row.isRead)), byCategory, averagePerDay };
  }

  async markAsRead(userId: string, id: string): Promise<void> {
    const notification = await this.db.notification.findUnique({ where: { id } });
    if (!notification || notification.userId !== userId) {
      throw AppError.notFound("NOTIFICATION_NOT_FOUND", "Notification introuvable.");
    }
    await this.db.notification.update({ where: { id }, data: { isRead: true } });
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.db.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
  }
}

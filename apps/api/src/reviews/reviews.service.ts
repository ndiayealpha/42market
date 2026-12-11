import { Injectable } from "@nestjs/common";
import {
  type AdminReviewDto,
  type AdminReviewsPageResponse,
  type AdminReviewsQuery,
  type MerchantReviewDto,
  type MerchantReviewsPageResponse,
  type MyReviewDto,
  nextCursorOf,
  type OrderReviewResponse,
  type PublicReviewDto,
  REVIEW_RULES,
  type ReviewStatusDto,
  type ShopReviewsPageResponse,
} from "@42markets/contracts";
import type { Prisma, Review } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";

const DAY_MS = 24 * 60 * 60 * 1000;

type ReviewAuthor = { firstName: string; lastName: string; deletedAt: Date | null };
type ReviewWithAuthor = Review & { user: ReviewAuthor };

/** "Jane D." — a deleted (anonymized) account keeps its review, without a name. */
export function reviewAuthorName(user: ReviewAuthor): string {
  if (user.deletedAt) return "Client 42 Markets";
  const initial = user.lastName.trim().charAt(0).toUpperCase();
  return initial ? `${user.firstName} ${initial}.` : user.firstName;
}

/** Editable by its author for REVIEW_RULES.editableDays after it was first written, unless the team hid it. */
export function isReviewEditable(review: Pick<Review, "createdAt" | "status">, now: Date): boolean {
  return review.status === "PUBLISHED" && now.getTime() - review.createdAt.getTime() <= REVIEW_RULES.editableDays * DAY_MS;
}

function toPublic(review: ReviewWithAuthor): PublicReviewDto {
  return {
    id: review.id,
    authorName: reviewAuthorName(review.user),
    rating: review.rating,
    comment: review.comment,
    createdAtIso: review.createdAt.toISOString(),
    merchantReply: review.merchantReply && review.merchantRepliedAt ? { text: review.merchantReply, repliedAtIso: review.merchantRepliedAt.toISOString() } : null,
  };
}

const AUTHOR_SELECT = { select: { firstName: true, lastName: true, deletedAt: true } } as const;

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  // ── Customer ──────────────────────────────────────────────────────────────

  async getForOrder(userId: string, orderId: string, now = new Date()): Promise<OrderReviewResponse> {
    const order = await this.findOwnOrder(userId, orderId);
    return {
      canReview: order.status === "COMPLETED",
      shopName: order.storeName,
      review: order.review ? this.toMine(order.review, now) : null,
    };
  }

  /** Creates the order's review, or updates it inside the edit window. */
  async upsertForOrder(userId: string, orderId: string, input: { rating: number; comment: string | null }, now = new Date()): Promise<OrderReviewResponse> {
    const order = await this.findOwnOrder(userId, orderId);
    if (order.status !== "COMPLETED") {
      throw AppError.conflict("ORDER_NOT_COLLECTED", "Vous pourrez donner votre avis une fois la commande retirée.");
    }
    if (order.review) {
      if (!isReviewEditable(order.review, now)) {
        throw AppError.conflict("REVIEW_LOCKED", "Cet avis ne peut plus être modifié.");
      }
      await this.db.review.update({ where: { id: order.review.id }, data: { rating: input.rating, comment: input.comment } });
    } else {
      try {
        await this.db.review.create({
          data: { id: createId(), orderId: order.id, shopId: order.shopId, userId, rating: input.rating, comment: input.comment },
        });
      } catch (error) {
        // Two submissions racing: the unique order_id keeps one review.
        if ((error as { code?: string }).code !== "P2002") throw error;
      }
    }
    return this.getForOrder(userId, orderId, now);
  }

  private async findOwnOrder(userId: string, orderId: string) {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: { id: true, userId: true, shopId: true, status: true, storeName: true, review: true },
    });
    // Someone else's order is "not found", never "forbidden".
    if (!order || order.userId !== userId) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    return order;
  }

  private toMine(review: Review, now: Date): MyReviewDto {
    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      status: review.status,
      createdAtIso: review.createdAt.toISOString(),
      updatedAtIso: review.updatedAt.toISOString(),
      canEdit: isReviewEditable(review, now),
      merchantReply: review.merchantReply && review.merchantRepliedAt ? { text: review.merchantReply, repliedAtIso: review.merchantRepliedAt.toISOString() } : null,
    };
  }

  // ── Public ────────────────────────────────────────────────────────────────

  async listForShop(slug: string, page: { cursor: number; limit: number }): Promise<ShopReviewsPageResponse> {
    const shop = await this.db.shop.findFirst({ where: { slug, ...LISTED_SHOP }, select: { id: true } });
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    const where: Prisma.ReviewWhereInput = { shopId: shop.id, status: "PUBLISHED" };
    const [rows, stats] = await Promise.all([
      this.db.review.findMany({ where, include: { user: AUTHOR_SELECT }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: page.cursor, take: page.limit }),
      this.stats(where),
    ]);
    return {
      reviews: rows.map(toPublic),
      rating: stats.rating,
      reviewCount: stats.count,
      nextCursor: nextCursorOf(page.cursor, page.limit, stats.count),
      totalCount: stats.count,
    };
  }

  private async stats(where: Prisma.ReviewWhereInput): Promise<{ rating: number; count: number }> {
    const aggregate = await this.db.review.aggregate({ where, _avg: { rating: true }, _count: { _all: true } });
    return { rating: Math.round((aggregate._avg.rating ?? 0) * 10) / 10, count: aggregate._count._all };
  }

  // ── Merchant ──────────────────────────────────────────────────────────────

  /** Every review of the shop (hidden ones included, flagged), newest first. */
  async listForMerchant(shopId: string, page: { cursor: number; limit: number }): Promise<MerchantReviewsPageResponse> {
    const where: Prisma.ReviewWhereInput = { shopId };
    const [rows, totalCount, published, unansweredCount] = await Promise.all([
      this.db.review.findMany({
        where,
        include: { user: AUTHOR_SELECT, order: { select: { reference: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: page.cursor,
        take: page.limit,
      }),
      this.db.review.count({ where }),
      this.stats({ shopId, status: "PUBLISHED" }),
      this.db.review.count({ where: { shopId, status: "PUBLISHED", merchantReply: null } }),
    ]);
    return {
      reviews: rows.map((row): MerchantReviewDto => ({ ...toPublic(row), orderReference: row.order.reference, status: row.status })),
      rating: published.rating,
      reviewCount: published.count,
      unansweredCount,
      nextCursor: nextCursorOf(page.cursor, page.limit, totalCount),
      totalCount,
    };
  }

  /** One public answer per review — it can't be edited afterwards (it may already have been read). */
  async reply(shopId: string, reviewId: string, text: string, now = new Date()): Promise<MerchantReviewDto> {
    const updated = await this.db.review.updateMany({
      where: { id: reviewId, shopId, merchantReply: null },
      data: { merchantReply: text, merchantRepliedAt: now },
    });
    if (updated.count === 0) {
      const exists = await this.db.review.findFirst({ where: { id: reviewId, shopId }, select: { id: true } });
      if (!exists) throw AppError.notFound("REVIEW_NOT_FOUND", "Avis introuvable.");
      throw AppError.conflict("REVIEW_ALREADY_ANSWERED", "Vous avez déjà répondu à cet avis.");
    }
    const row = await this.db.review.findUniqueOrThrow({ where: { id: reviewId }, include: { user: AUTHOR_SELECT, order: { select: { reference: true } } } });
    return { ...toPublic(row), orderReference: row.order.reference, status: row.status };
  }

  // ── Admin ─────────────────────────────────────────────────────────────────

  async listForAdmin(query: AdminReviewsQuery): Promise<AdminReviewsPageResponse> {
    const where: Prisma.ReviewWhereInput = query.status ? { status: query.status } : {};
    const [rows, totalCount] = await Promise.all([
      this.db.review.findMany({
        where,
        include: { user: AUTHOR_SELECT, order: { select: { reference: true } }, shop: { select: { slug: true, name: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: query.cursor,
        take: query.limit,
      }),
      this.db.review.count({ where }),
    ]);
    return {
      reviews: rows.map((row): AdminReviewDto => ({ ...toPublic(row), orderReference: row.order.reference, status: row.status, shop: row.shop })),
      nextCursor: nextCursorOf(query.cursor, query.limit, totalCount),
      totalCount,
    };
  }

  async setStatus(reviewId: string, status: ReviewStatusDto): Promise<AdminReviewDto> {
    const existing = await this.db.review.findUnique({ where: { id: reviewId }, select: { id: true } });
    if (!existing) throw AppError.notFound("REVIEW_NOT_FOUND", "Avis introuvable.");
    const row = await this.db.review.update({
      where: { id: reviewId },
      data: { status },
      include: { user: AUTHOR_SELECT, order: { select: { reference: true } }, shop: { select: { slug: true, name: true } } },
    });
    return { ...toPublic(row), orderReference: row.order.reference, status: row.status, shop: row.shop };
  }
}

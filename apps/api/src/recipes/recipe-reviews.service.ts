import { Injectable } from "@nestjs/common";
import {
  nextCursorOf,
  type RecipeReviewDto,
  type RecipeReviewsPageResponse,
} from "@42markets/contracts";
import type { Prisma, RecipeReview } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { reviewAuthorName } from "../reviews/reviews.service.js";

export interface RecipeRatingStats {
  /** One decimal; null while the recipe has no published review. */
  ratingAverage: number | null;
  reviewCount: number;
}

type Db = PrismaService["client"];

const roundOneDecimal = (value: number) => Math.round(value * 10) / 10;

/** Published reviews' average and count, per recipe (recipes without any are absent from the map). */
export async function recipeRatingStats(db: Db, recipeIds: string[]): Promise<Map<string, RecipeRatingStats>> {
  if (recipeIds.length === 0) return new Map();
  const groups = await db.recipeReview.groupBy({
    by: ["recipeId"],
    where: { recipeId: { in: recipeIds }, status: "PUBLISHED" },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(
    groups.map((group) => [
      group.recipeId,
      { ratingAverage: group._avg.rating === null ? null : roundOneDecimal(group._avg.rating), reviewCount: group._count._all },
    ]),
  );
}

type ReviewWithAuthor = RecipeReview & { user: { firstName: string; lastName: string; deletedAt: Date | null } };

function toDto(review: ReviewWithAuthor): RecipeReviewDto {
  return {
    id: review.id,
    authorName: reviewAuthorName(review.user),
    rating: review.rating,
    comment: review.comment,
    createdAtIso: review.createdAt.toISOString(),
  };
}

const AUTHOR_SELECT = { select: { firstName: true, lastName: true, deletedAt: true } } as const;

/** Customers' reviews of the editorial recipes: public list, one review per signed-in customer. */
@Injectable()
export class RecipeReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  /** A published recipe's id, or 404 (an unpublished recipe is as good as unknown). */
  private async publishedRecipeId(slug: string, now: Date): Promise<string> {
    const recipe = await this.db.recipe.findFirst({
      where: { slug, isPublished: true, publishedAt: { lte: now } },
      select: { id: true },
    });
    if (!recipe) throw AppError.notFound("RECIPE_NOT_FOUND", "Recette introuvable.");
    return recipe.id;
  }

  async list(slug: string, page: { cursor: number; limit: number }, now = new Date()): Promise<RecipeReviewsPageResponse> {
    const recipeId = await this.publishedRecipeId(slug, now);
    const where: Prisma.RecipeReviewWhereInput = { recipeId, status: "PUBLISHED" };
    const [rows, stats] = await Promise.all([
      this.db.recipeReview.findMany({
        where,
        include: { user: AUTHOR_SELECT },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: page.cursor,
        take: page.limit,
      }),
      recipeRatingStats(this.db, [recipeId]),
    ]);
    const { ratingAverage, reviewCount } = stats.get(recipeId) ?? { ratingAverage: null, reviewCount: 0 };
    return {
      reviews: rows.map(toDto),
      ratingAverage,
      reviewCount,
      nextCursor: nextCursorOf(page.cursor, page.limit, reviewCount),
      totalCount: reviewCount,
    };
  }

  /** Creates the customer's review of the recipe, or replaces it (one per customer and recipe). */
  async submit(userId: string, slug: string, input: { rating: number; comment: string | null }, now = new Date()) {
    const recipeId = await this.publishedRecipeId(slug, now);
    const where = { userId_recipeId: { userId, recipeId } };
    const existing = await this.db.recipeReview.findUnique({ where, select: { status: true } });
    if (existing?.status === "HIDDEN") {
      throw AppError.conflict("REVIEW_HIDDEN", "Votre avis a été retiré par l'équipe 42 Markets.");
    }
    const data = { rating: input.rating, comment: input.comment };
    try {
      await this.db.recipeReview.upsert({ where, create: { id: createId(), userId, recipeId, ...data }, update: data });
    } catch (error) {
      // Two first submissions racing: the unique (user, recipe) kept one, this one replaces it.
      if ((error as { code?: string }).code !== "P2002") throw error;
      await this.db.recipeReview.update({ where, data });
    }
    const [mine, stats] = await Promise.all([
      this.db.recipeReview.findUniqueOrThrow({ where, include: { user: AUTHOR_SELECT } }),
      recipeRatingStats(this.db, [recipeId]),
    ]);
    const { ratingAverage, reviewCount } = stats.get(recipeId) ?? { ratingAverage: null, reviewCount: 0 };
    return { review: toDto(mine), ratingAverage, reviewCount };
  }
}

export type SubmitRecipeReviewResult = Awaited<ReturnType<RecipeReviewsService["submit"]>>;

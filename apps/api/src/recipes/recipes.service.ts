import { Injectable } from "@nestjs/common";
import {
  nextCursorOf,
  type RecipeDifficultyDto,
  type RecipeDto,
  type RecipesPageResponse,
  type RecipesQuery,
} from "@42markets/contracts";
import type { Prisma } from "@42markets/db";

import { effectivePrice, isPromoRunning } from "../catalog/product-rules.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { recipeRatingStats, type RecipeRatingStats } from "./recipe-reviews.service.js";

const RECIPE_INCLUDE = {
  ingredients: {
    orderBy: { position: "asc" },
    include: {
      product: {
        include: { shop: { select: { slug: true, name: true, status: true, openedAt: true } } },
      },
    },
  },
} satisfies Prisma.RecipeInclude;

type RecipeRow = Prisma.RecipeGetPayload<{ include: typeof RECIPE_INCLUDE }>;

interface RecipeContent {
  chefTipAuthor?: string | null;
  chefTip?: string | null;
  pairingTip?: string | null;
  equipmentTip?: string | null;
  substitutionTip?: string | null;
  steps?: Array<{
    order: number;
    title: string;
    description: string;
    durationLabel?: string | null;
  }>;
}

/** "Thiéboudienne" ↔ "thieboudienne": accent- and case-insensitive. */
function fold(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

@Injectable()
export class RecipesService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  /**
   * Published recipes, filtered and paged. The catalog is small and
   * editorial, so matching (accent-insensitive `q`) and region counts run on
   * a light projection; only the requested page is loaded in full.
   */
  async list(
    query: RecipesQuery,
    now = new Date(),
  ): Promise<RecipesPageResponse> {
    const candidates = await this.db.recipe.findMany({
      where: {
        isPublished: true,
        publishedAt: { lte: now },
        ...(query.slugs ? { slug: { in: query.slugs } } : {}),
      },
      select: {
        id: true,
        title: true,
        description: true,
        region: true,
        durationMinutes: true,
        publishedAt: true,
      },
    });
    const needle = query.q ? fold(query.q) : "";
    const matching = needle
      ? candidates.filter(
          (recipe) =>
            fold(recipe.title).includes(needle) ||
            fold(recipe.description).includes(needle),
        )
      : candidates;

    const counts = new Map<string, number>();
    for (const recipe of matching)
      counts.set(recipe.region, (counts.get(recipe.region) ?? 0) + 1);

    const inRegion = query.region
      ? matching.filter((recipe) => recipe.region === query.region)
      : matching;
    const sorted = [...inRegion].sort((a, b) =>
      query.sort === "duration-asc"
        ? a.durationMinutes - b.durationMinutes || a.id.localeCompare(b.id)
        : b.publishedAt.getTime() - a.publishedAt.getTime() ||
          a.id.localeCompare(b.id),
    );
    const pageIds = sorted
      .slice(query.cursor, query.cursor + query.limit)
      .map((recipe) => recipe.id);
    const rows = await this.db.recipe.findMany({
      where: { id: { in: pageIds } },
      include: RECIPE_INCLUDE,
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const stats = await recipeRatingStats(this.db, pageIds);

    return {
      recipes: pageIds.flatMap((id) => {
        const row = byId.get(id);
        return row ? [toRecipeDto(row, now, stats.get(id))] : [];
      }),
      nextCursor: nextCursorOf(query.cursor, query.limit, sorted.length),
      totalCount: sorted.length,
      regionCounts: [...counts.entries()]
        .map(([region, count]) => ({ region, count }))
        .sort((a, b) => a.region.localeCompare(b.region)),
    };
  }

  async getBySlug(slug: string, now = new Date()): Promise<RecipeDto> {
    const row = await this.db.recipe.findFirst({
      where: { slug, isPublished: true, publishedAt: { lte: now } },
      include: RECIPE_INCLUDE,
    });
    if (!row)
      throw AppError.notFound("RECIPE_NOT_FOUND", "Recette introuvable.");
    const stats = await recipeRatingStats(this.db, [row.id]);
    return toRecipeDto(row, now, stats.get(row.id));
  }
}

export function toRecipeDto(row: RecipeRow, now: Date, rating?: RecipeRatingStats): RecipeDto {
  const content = (row.content ?? {}) as RecipeContent;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    countries: row.countries,
    flag: row.flag,
    region: row.region,
    durationMinutes: row.durationMinutes,
    prepMinutes: row.prepMinutes,
    cookMinutes: row.cookMinutes,
    servings: row.servings,
    difficulty: row.difficulty as RecipeDifficultyDto,
    description: row.description,
    imageUrl: row.imageUrl,
    imageAlt: row.imageAlt,
    originTag: row.originTag,
    originBadge: row.originBadge,
    publishedAtIso: row.publishedAt.toISOString(),
    ratingAverage: rating?.ratingAverage ?? null,
    reviewCount: rating?.reviewCount ?? 0,
    chefTipAuthor: content.chefTipAuthor ?? null,
    chefTip: content.chefTip ?? null,
    pairingTip: content.pairingTip ?? null,
    equipmentTip: content.equipmentTip ?? null,
    substitutionTip: content.substitutionTip ?? null,
    steps: (content.steps ?? []).map((step) => ({
      order: step.order,
      title: step.title,
      description: step.description,
      durationLabel: step.durationLabel ?? null,
    })),
    ingredients: row.ingredients.map((ingredient) => {
      const product = ingredient.product;
      // A product of a shop that isn't public (pending review, not opened yet, suspended) is not shown.
      const visible =
        product && product.shop.status === "ACTIVE" && product.shop.openedAt !== null ? product : null;
      return {
        id: ingredient.id,
        label: ingredient.label,
        quantityLabel: ingredient.quantityLabel,
        product: visible
          ? {
              id: visible.id,
              slug: visible.slug,
              name: visible.name,
              packagingLabel: visible.packagingLabel,
              price: effectivePrice(visible, now),
              compareAtPrice: isPromoRunning(visible, now)
                ? visible.compareAtPrice
                : null,
              imageUrl: visible.imageUrl,
              shopSlug: visible.shop.slug,
              shopName: visible.shop.name,
              isAvailable: visible.isActive && visible.stockQuantity > 0,
              stockQuantity: Math.max(0, visible.stockQuantity),
            }
          : null,
      };
    }),
  };
}

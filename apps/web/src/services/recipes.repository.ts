import type {
  RecipeDto,
  RecipeReviewDto,
  RecipeReviewRequest,
  RecipeReviewsPageResponse,
  RecipesPageResponse,
  RecipeSortDto,
} from "@42markets/contracts";

import type { FlagCode } from "@/src/components/atoms/Flag/Flag";
import {
  RECIPE_PAGE_SIZE,
  type Recipe,
  type RecipeRegionCount,
  toRecipeRegionCounts,
} from "@/src/domain/recipe";
import type { TerroirRegionSlug } from "@/src/domain/terroir";
import { publicApiUrl } from "@/src/lib/backend/public-fetch";

export interface RecipesPage {
  recipes: Recipe[];
  totalCount: number;
  nextCursor: number | null;
  regionCounts: RecipeRegionCount[];
}

export interface ListRecipesParams {
  region?: TerroirRegionSlug | "all";
  q?: string;
  sort?: RecipeSortDto;
  /** Only these recipes (favorites). */
  slugs?: string[];
  cursor?: number;
  limit?: number;
}

/** `POST /recipes/:slug/reviews` answer: the caller's review and the recipe's new rating. */
export interface SubmittedRecipeReview {
  review: RecipeReviewDto;
  ratingAverage: number | null;
  reviewCount: number;
}

/** Raised when the API refuses a review — `message` is its own French message. */
export class RecipeReviewError extends Error {
  constructor(
    message: string,
    readonly code: string | undefined,
    readonly status: number,
  ) {
    super(message);
    this.name = "RecipeReviewError";
  }
}

export interface RecipesRepository {
  list(params?: ListRecipesParams): Promise<RecipesPage>;
  getBySlug(slug: string): Promise<Recipe | null>;
  /** Published reviews of a recipe, newest first. */
  listReviews(slug: string, cursor?: number, limit?: number): Promise<RecipeReviewsPageResponse>;
  /** Signed-in customers only (the session cookie goes through apps/web's own route). */
  submitReview(slug: string, input: RecipeReviewRequest): Promise<SubmittedRecipeReview>;
}

export function toRecipe(dto: RecipeDto): Recipe {
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    subtitle: dto.subtitle ?? undefined,
    countries: dto.countries,
    flag: (dto.flag ?? "fr") as FlagCode,
    region: dto.region as TerroirRegionSlug,
    durationMinutes: dto.durationMinutes,
    prepMinutes: dto.prepMinutes ?? undefined,
    cookMinutes: dto.cookMinutes ?? undefined,
    servings: dto.servings,
    difficulty: dto.difficulty,
    description: dto.description,
    image: { src: dto.imageUrl ?? undefined, alt: dto.imageAlt },
    rating: dto.ratingAverage !== null && dto.reviewCount > 0 ? { average: dto.ratingAverage, count: dto.reviewCount } : undefined,
    originTag: dto.originTag ?? undefined,
    originBadge: dto.originBadge ?? undefined,
    publishedAtIso: dto.publishedAtIso,
    detail: {
      chefTipAuthor: dto.chefTipAuthor ?? undefined,
      chefTip: dto.chefTip ?? undefined,
      pairingTip: dto.pairingTip ?? undefined,
      equipmentTip: dto.equipmentTip ?? undefined,
      substitutionTip: dto.substitutionTip ?? undefined,
      steps: dto.steps.map((step) => ({
        order: step.order,
        title: step.title,
        description: step.description,
        durationLabel: step.durationLabel ?? undefined,
      })),
      ingredients: dto.ingredients.map((ingredient) => ({
        id: ingredient.id,
        label: ingredient.label,
        quantityLabel: ingredient.quantityLabel,
        product: ingredient.product
          ? {
              id: ingredient.product.id,
              slug: ingredient.product.slug,
              name: ingredient.product.name,
              packagingLabel: ingredient.product.packagingLabel,
              price: ingredient.product.price,
              compareAtPrice: ingredient.product.compareAtPrice,
              imageUrl: ingredient.product.imageUrl,
              storeSlug: ingredient.product.shopSlug,
              storeName: ingredient.product.shopName,
              isAvailable: ingredient.product.isAvailable,
              stockQuantity: ingredient.product.stockQuantity,
            }
          : null,
      })),
    },
  };
}

const EMPTY_PAGE: RecipesPage = {
  recipes: [],
  totalCount: 0,
  nextCursor: null,
  regionCounts: toRecipeRegionCounts([]),
};

/**
 * `GET /recipes*` on apps/api — the editorial recipes live in the database.
 * Works from Server and Client Components alike (see `publicApiUrl`).
 */
export const recipesRepository: RecipesRepository = {
  async list({
    region,
    q,
    sort,
    slugs,
    cursor = 0,
    limit = RECIPE_PAGE_SIZE,
  } = {}) {
    if (slugs && slugs.length === 0) return EMPTY_PAGE;
    const params = new URLSearchParams({
      cursor: String(cursor),
      limit: String(limit),
    });
    if (region && region !== "all") params.set("region", region);
    if (q?.trim()) params.set("q", q.trim());
    if (sort) params.set("sort", sort);
    if (slugs) params.set("slugs", slugs.join(","));
    const response = await fetch(
      publicApiUrl(`/recipes?${params.toString()}`),
      { cache: "no-store" },
    );
    if (!response.ok)
      throw new Error(`GET /recipes failed with ${response.status}`);
    const json: { data: RecipesPageResponse } = await response.json();
    return {
      recipes: json.data.recipes.map(toRecipe),
      totalCount: json.data.totalCount,
      nextCursor: json.data.nextCursor,
      regionCounts: toRecipeRegionCounts(json.data.regionCounts),
    };
  },

  async getBySlug(slug) {
    const response = await fetch(
      publicApiUrl(`/recipes/${encodeURIComponent(slug)}`),
      { cache: "no-store" },
    );
    if (response.status === 404) return null;
    if (!response.ok)
      throw new Error(`GET /recipes/${slug} failed with ${response.status}`);
    const json: { data: { recipe: RecipeDto } } = await response.json();
    return toRecipe(json.data.recipe);
  },

  async listReviews(slug, cursor = 0, limit = 5) {
    const response = await fetch(
      publicApiUrl(`/recipes/${encodeURIComponent(slug)}/reviews?cursor=${cursor}&limit=${limit}`),
      { cache: "no-store" },
    );
    if (!response.ok)
      throw new Error(`GET /recipes/${slug}/reviews failed with ${response.status}`);
    const json: { data: RecipeReviewsPageResponse } = await response.json();
    return json.data;
  },

  async submitReview(slug, input) {
    const response = await fetch(`/api/recipes/${encodeURIComponent(slug)}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const json: { data?: SubmittedRecipeReview; message?: string; code?: string } = await response.json().catch(() => ({}));
    if (!response.ok || !json.data)
      throw new RecipeReviewError(json.message ?? "Une erreur est survenue. Réessayez dans un instant.", json.code, response.status);
    return json.data;
  },
};

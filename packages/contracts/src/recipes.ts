import { z } from "zod";

import {
  isoTimestampSchema,
  pageMetaSchema,
  paginationQuerySchema,
} from "./common.js";
import { REVIEW_RULES } from "./reviews.js";

/** Editorial recipes, stored in the database (`recipes` / `recipe_ingredients`). */

export const recipeDifficultySchema = z.enum(["facile", "moyen", "difficile"]);
export type RecipeDifficultyDto = z.infer<typeof recipeDifficultySchema>;

/** "recent" = latest published first; "duration-asc" = quickest first. */
export const recipeSortSchema = z.enum(["recent", "duration-asc"]);
export type RecipeSortDto = z.infer<typeof recipeSortSchema>;

export const recipeStepSchema = z.object({
  order: z.number().int(),
  title: z.string(),
  description: z.string(),
  durationLabel: z.string().nullable(),
});

/**
 * The real product a shop sells for an ingredient — live price and stock
 * from the product row, never a figure stored with the recipe. Only
 * products of ACTIVE shops are exposed.
 */
export const recipeIngredientProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  packagingLabel: z.string(),
  price: z.number(),
  /** Crossed-out price, only while a promotion is running. */
  compareAtPrice: z.number().nullable(),
  imageUrl: z.string().nullable(),
  shopSlug: z.string(),
  shopName: z.string(),
  /** Listed and in stock right now. */
  isAvailable: z.boolean(),
  /** Units the shop has, so the cabas never goes above it. */
  stockQuantity: z.number().int(),
});
export type RecipeIngredientProductDto = z.infer<
  typeof recipeIngredientProductSchema
>;

export const recipeIngredientSchema = z.object({
  id: z.string(),
  label: z.string(),
  quantityLabel: z.string(),
  /** null = shopping-list line only (no product linked). */
  product: recipeIngredientProductSchema.nullable(),
});
export type RecipeIngredientDto = z.infer<typeof recipeIngredientSchema>;

export const recipeDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  countries: z.array(z.string()),
  flag: z.string().nullable(),
  region: z.string(),
  /** Total time, rests included. */
  durationMinutes: z.number().int(),
  /** Optional split of the total (both null = not detailed). */
  prepMinutes: z.number().int().nullable(),
  cookMinutes: z.number().int().nullable(),
  servings: z.number().int(),
  difficulty: recipeDifficultySchema,
  description: z.string(),
  imageUrl: z.string().nullable(),
  imageAlt: z.string(),
  originTag: z.string().nullable(),
  originBadge: z.string().nullable(),
  publishedAtIso: isoTimestampSchema,
  chefTipAuthor: z.string().nullable(),
  chefTip: z.string().nullable(),
  pairingTip: z.string().nullable(),
  equipmentTip: z.string().nullable(),
  substitutionTip: z.string().nullable(),
  steps: z.array(recipeStepSchema),
  ingredients: z.array(recipeIngredientSchema),
  /** Average of the PUBLISHED reviews, one decimal — null while there is none. */
  ratingAverage: z.number().nullable(),
  reviewCount: z.number().int(),
});
export type RecipeDto = z.infer<typeof recipeDtoSchema>;

/**
 * `GET /recipes?region=&q=&sort=&slugs=&cursor=&limit=` — published only.
 * `slugs` (comma-separated) fetches given recipes (favorites); `q` matches
 * title/description, accent-insensitive.
 */
export const recipesQuerySchema = paginationQuerySchema(12).extend({
  region: z.string().trim().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  sort: recipeSortSchema.default("recent"),
  slugs: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((value) =>
      value
        ? value
            .split(",")
            .map((slug) => slug.trim())
            .filter(Boolean)
        : undefined,
    ),
});
export type RecipesQuery = z.infer<typeof recipesQuerySchema>;

export const recipeRegionCountSchema = z.object({
  region: z.string(),
  count: z.number().int(),
});

export const recipesPageResponseSchema = pageMetaSchema.extend({
  recipes: z.array(recipeDtoSchema),
  /** Published recipes per region, for the region chips (ignores `region`, honors `q`). */
  regionCounts: z.array(recipeRegionCountSchema),
});
export type RecipesPageResponse = z.infer<typeof recipesPageResponseSchema>;

/**
 * Customers' reviews of a recipe. Any signed-in customer can rate a recipe
 * once (re-submitting edits their review); a recipe's rating is the average
 * of its PUBLISHED reviews and is absent until one exists.
 */
export const recipeReviewRequestSchema = z.object({
  rating: z
    .number({ error: "Choisissez une note de 1 à 5." })
    .int("Choisissez une note de 1 à 5.")
    .min(REVIEW_RULES.minRating, "Choisissez une note de 1 à 5.")
    .max(REVIEW_RULES.maxRating, "Choisissez une note de 1 à 5."),
  comment: z
    .string()
    .trim()
    .max(REVIEW_RULES.commentMaxLength, `${REVIEW_RULES.commentMaxLength} caractères maximum.`)
    .nullish()
    .transform((value) => (value ? value : null)),
});
export type RecipeReviewRequest = z.input<typeof recipeReviewRequestSchema>;

/** A review as anyone sees it: first name + initial only. */
export const recipeReviewSchema = z.object({
  id: z.string(),
  /** "Jane D." — "Client 42 Markets" for a deleted account. */
  authorName: z.string(),
  rating: z.number().int(),
  comment: z.string().nullable(),
  createdAtIso: isoTimestampSchema,
});
export type RecipeReviewDto = z.infer<typeof recipeReviewSchema>;

export const recipeReviewsQuerySchema = paginationQuerySchema(5);

/** `GET /recipes/:slug/reviews` — newest first, PUBLISHED only. */
export const recipeReviewsPageResponseSchema = pageMetaSchema.extend({
  ratingAverage: z.number().nullable(),
  reviewCount: z.number().int(),
  reviews: z.array(recipeReviewSchema),
});
export type RecipeReviewsPageResponse = z.infer<typeof recipeReviewsPageResponseSchema>;

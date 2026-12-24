import { z } from "zod";

import {
  isoTimestampSchema,
  pageMetaSchema,
  paginationQuerySchema,
} from "./common.js";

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
  durationMinutes: z.number().int(),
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

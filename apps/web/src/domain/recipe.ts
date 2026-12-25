import type { FlagCode } from "@/src/components/atoms/Flag/Flag";
import type { Media } from "@/src/domain/store-merchandising";
import {
  TERROIR_REGION_CONFIG,
  type TerroirRegionSlug,
} from "@/src/domain/terroir";

export type RecipeDifficulty = "facile" | "moyen" | "difficile";

export const RECIPE_DIFFICULTY_CONFIG: Record<
  RecipeDifficulty,
  { label: string }
> = {
  facile: { label: "Facile" },
  moyen: { label: "Moyen" },
  difficile: { label: "Difficile" },
};

/**
 * The real product a shop sells for an ingredient — price and stock read
 * live by apps/api from the product row, never stored with the recipe.
 */
export interface RecipeIngredientProduct {
  id: string;
  slug: string;
  name: string;
  packagingLabel: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string | null;
  storeSlug: string;
  storeName: string;
  isAvailable: boolean;
  /** Units the shop has (apps/api's `stockQuantity`), so the cabas never goes above it. */
  stockQuantity?: number;
}

export interface RecipeIngredient {
  id: string;
  label: string;
  quantityLabel: string;
  /** null = shopping-list line only (no product linked). */
  product: RecipeIngredientProduct | null;
}

export interface RecipeStep {
  order: number;
  title: string;
  description: string;
  durationLabel?: string;
}

export interface RecipeDetail {
  chefTipAuthor?: string;
  chefTip?: string;
  pairingTip?: string;
  equipmentTip?: string;
  substitutionTip?: string;
  steps: RecipeStep[];
  ingredients: RecipeIngredient[];
}

export interface Recipe {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  countries: string[];
  flag: FlagCode;
  region: TerroirRegionSlug;
  /** Total time, rests included. */
  durationMinutes: number;
  /** Optional split of the total — both absent = not detailed. */
  prepMinutes?: number;
  cookMinutes?: number;
  servings: number;
  difficulty: RecipeDifficulty;
  description: string;
  image: Media;
  /** Customers' rating — absent until at least one real review exists. */
  rating?: { average: number; count: number };
  originTag?: string;
  originBadge?: string;
  publishedAtIso: string;
  detail: RecipeDetail;
}

/** The stand-in picture the demo recipes were seeded with before they had a photo of the dish. */
export const RECIPE_PLACEHOLDER_IMAGE = "/login-visual.jpg";

/** Whether the recipe shows a photo of its own dish (not missing, not the seed stand-in). */
export function hasRecipePhoto(recipe: Pick<Recipe, "image">): boolean {
  return Boolean(recipe.image.src) && recipe.image.src !== RECIPE_PLACEHOLDER_IMAGE;
}

/** The home showcase: recipes with a photo of their dish first, each group keeping its order (latest first). */
export function recipesWithPhotoFirst<T extends Pick<Recipe, "image">>(recipes: readonly T[]): T[] {
  return [...recipes.filter(hasRecipePhoto), ...recipes.filter((recipe) => !hasRecipePhoto(recipe))];
}

/** Ingredients a customer can put in the cart right now: linked to a real product, in stock. */
export function getAvailableIngredientProducts(
  recipe: Recipe,
): Array<RecipeIngredient & { product: RecipeIngredientProduct }> {
  return recipe.detail.ingredients.filter(
    (
      ingredient,
    ): ingredient is RecipeIngredient & { product: RecipeIngredientProduct } =>
      ingredient.product?.isAvailable === true,
  );
}

/** Sum of prices, to the cent (no float drift: 0.1 + 0.2). */
export function sumProductPrices(products: ReadonlyArray<{ price: number }>): number {
  return Math.round(products.reduce((sum, product) => sum + product.price, 0) * 100) / 100;
}

export interface RecipeShop {
  slug: string;
  name: string;
}

type PurchasableIngredient = RecipeIngredient & { product: RecipeIngredientProduct };

/** The ingredients one shop can sell right now (the cabas holds a single shop). */
export function getShopIngredientProducts(recipe: Recipe, shopSlug: string): PurchasableIngredient[] {
  return getAvailableIngredientProducts(recipe).filter((ingredient) => ingredient.product.storeSlug === shopSlug);
}

/** The shops selling at least one in-stock ingredient, the one covering the most ingredients first. */
export function getRecipeShops(recipe: Recipe): RecipeShop[] {
  const shops = new Map<string, RecipeShop & { count: number }>();
  for (const { product } of getAvailableIngredientProducts(recipe)) {
    const known = shops.get(product.storeSlug);
    if (known) known.count += 1;
    else shops.set(product.storeSlug, { slug: product.storeSlug, name: product.storeName, count: 1 });
  }
  return [...shops.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"))
    .map(({ slug, name }) => ({ slug, name }));
}

/** What the in-stock ingredients of the best-covered shop cost together; null when none is in stock. */
export function recipeBasketFrom(recipe: Recipe): number | null {
  const [shop] = getRecipeShops(recipe);
  if (!shop) return null;
  return sumProductPrices(getShopIngredientProducts(recipe, shop.slug).map((ingredient) => ingredient.product));
}

/** True when one shop has every ingredient of the recipe in stock. */
export function isRecipeBasketComplete(recipe: Recipe): boolean {
  const [shop] = getRecipeShops(recipe);
  return shop !== undefined && getShopIngredientProducts(recipe, shop.slug).length === recipe.detail.ingredients.length;
}

/** Server-side sorts (apps/api): latest published first, or quickest first. */
export type RecipeSortOption = "recent" | "duration-asc";

export const RECIPE_SORT_CONFIG: Record<RecipeSortOption, { label: string }> = {
  recent: { label: "Plus récentes" },
  "duration-asc": { label: "Temps de préparation" },
};

export interface RecipeRegionCount {
  region: TerroirRegionSlug | "all";
  label: string;
  count: number;
}

/** "Tous les Terroirs" plus one entry per region that actually has at least one recipe — never a chip for an empty region. Counts come from apps/api. */
export function toRecipeRegionCounts(
  counts: Array<{ region: string; count: number }>,
): RecipeRegionCount[] {
  const known = counts.filter(
    (entry): entry is { region: TerroirRegionSlug; count: number } =>
      entry.region in TERROIR_REGION_CONFIG && entry.count > 0,
  );
  const total = counts.reduce((sum, entry) => sum + entry.count, 0);
  return [
    { region: "all" as const, label: "Tous les Terroirs", count: total },
    ...(Object.keys(TERROIR_REGION_CONFIG) as TerroirRegionSlug[]).flatMap(
      (region) => {
        const entry = known.find((candidate) => candidate.region === region);
        return entry
          ? [
              {
                region,
                label: TERROIR_REGION_CONFIG[region].label,
                count: entry.count,
              },
            ]
          : [];
      },
    ),
  ];
}

export function parseRecipeSort(
  value: string | string[] | undefined,
): RecipeSortOption {
  return value === "duration-asc" ? "duration-asc" : "recent";
}

export function parseRecipeRegionFilter(
  value: string | string[] | undefined,
  regions: TerroirRegionSlug[],
): TerroirRegionSlug | "all" {
  return typeof value === "string" &&
    regions.includes(value as TerroirRegionSlug)
    ? (value as TerroirRegionSlug)
    : "all";
}

export const RECIPE_PAGE_SIZE = 12;

export function getRecipeTotalPages(totalCount: number): number {
  return Math.max(1, Math.ceil(totalCount / RECIPE_PAGE_SIZE));
}

export function parseRecipePage(value: string | string[] | undefined): number {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : NaN;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

/** "48 recettes" / "1 recette" — fr-FR treats 0 as plural, same convention as `formatStoreCountLabel`. */
export function formatRecipeCountLabel(count: number): string {
  return count === 1 ? "1 recette" : `${count} recettes`;
}

export interface RecipeJsonLdInput {
  recipe: Recipe;
  canonicalUrl: string;
}

/** Mirrors `buildProductJsonLd`'s shape/escaping exactly (same `</script>`-injection guard). */
export function buildRecipeJsonLd({
  recipe,
  canonicalUrl,
}: RecipeJsonLdInput): string {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.title,
    image: recipe.image.src ? [recipe.image.src] : [],
    description: recipe.description,
    recipeCuisine: recipe.countries.join(", "),
    recipeYield: `${recipe.servings} portions`,
    totalTime: `PT${recipe.durationMinutes}M`,
    ...(recipe.prepMinutes !== undefined && { prepTime: `PT${recipe.prepMinutes}M` }),
    ...(recipe.cookMinutes !== undefined && { cookTime: `PT${recipe.cookMinutes}M` }),
    // Only real customer reviews: never a rating the page doesn't show.
    ...(recipe.rating && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: recipe.rating.average, reviewCount: recipe.rating.count },
    }),
    recipeIngredient: recipe.detail.ingredients.map(
      (ingredient) => `${ingredient.label} (${ingredient.quantityLabel})`,
    ),
    recipeInstructions: recipe.detail.steps.map((step) => ({
      "@type": "HowToStep",
      name: step.title,
      text: step.description,
    })),
    url: canonicalUrl,
  };
  return JSON.stringify(jsonLd).replace(/</g, "\\u003c");
}

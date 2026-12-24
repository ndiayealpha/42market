import type { FavoriteProduct, FavoriteRecipe } from "@/src/domain/favorites";
import { getAvailableIngredientProducts, type Recipe } from "@/src/domain/recipe";
import { terroirRegionFromOrigin } from "@/src/domain/terroir";
import { routes } from "@/src/lib/routing/routes";
import { favoritesRepository } from "@/src/services/favorites.repository";
import { recipesRepository } from "@/src/services/recipes.repository";
import { type ProductDto, productsApi } from "@/src/services/shops.api";

/** "500g" / "1L" / "250ml" in a packaging label → the per-weight price basis; none for "la botte", "la pièce"… */
export function parseUnitBasis(packagingLabel: string): FavoriteProduct["unitBasis"] {
  const match = packagingLabel.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i);
  if (!match) return undefined;
  const amount = Number(match[1]);
  switch (match[2].toLowerCase()) {
    case "kg":
      return { quantity: amount * 1000, unit: "g" };
    case "g":
      return { quantity: amount, unit: "g" };
    case "l":
      return { quantity: amount * 1000, unit: "ml" };
    default:
      return { quantity: amount, unit: "ml" };
  }
}

function toFavoriteProduct(dto: ProductDto): FavoriteProduct {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    packagingLabel: dto.packagingLabel,
    price: dto.price,
    storeSlug: dto.storeSlug,
    storeName: dto.storeName,
    stockQuantity: dto.stockQuantity,
    stockStatus: dto.isOutOfStock ? "out-of-stock" : dto.isLowStock ? "low-stock" : "in-stock",
    terroirRegion: terroirRegionFromOrigin(dto.origin),
    image: { src: dto.imageUrl ?? undefined, alt: dto.name },
    unitBasis: parseUnitBasis(dto.packagingLabel),
  };
}

/** Favoris-tab shape of a published recipe. Recipe favorites are keyed by slug. */
function toFavoriteRecipe(recipe: Recipe): FavoriteRecipe {
  return {
    id: recipe.slug,
    name: recipe.title,
    servings: recipe.servings,
    image: recipe.image,
    href: routes.main.recipeDetail(recipe.slug),
    ingredientCount: recipe.detail.ingredients.length,
    inStockCount: getAvailableIngredientProducts(recipe).length,
    durationMinutes: recipe.durationMinutes,
    difficulty: recipe.difficulty,
    terroirRegion: recipe.region,
  };
}

/**
 * The catalog of favoritable products/recipes — distinct from
 * `favorites.repository`, which only tracks WHICH ids are favorited per
 * kind. The Favoris page joins the two: favorited ids (favorites.repository)
 * ∩ this catalog = what actually renders.
 */
export interface FavoritesCatalogRepository {
  getFavoriteProductsCatalog(): Promise<FavoriteProduct[]>;
  getFavoriteRecipesCatalog(): Promise<FavoriteRecipe[]>;
  getRecentOrder(): Promise<string[]>;
}

/**
 * Products: the user's favorited ids, resolved against the real catalog
 * (`GET /products?ids=…`) — a product deleted or deactivated since simply
 * drops out. Recipes likewise: favorited slugs resolved against the published
 * recipes (`GET /recipes?slugs=…`).
 */
export const favoritesCatalogRepository: FavoritesCatalogRepository = {
  async getFavoriteProductsCatalog() {
    const ids = [...(await favoritesRepository.getFavoriteIds("product"))];
    if (ids.length === 0) return [];
    const products = await productsApi.search({ ids: ids.join(","), limit: 100 });
    return products.map(toFavoriteProduct);
  },
  async getFavoriteRecipesCatalog() {
    const slugs = [...(await favoritesRepository.getFavoriteIds("recipe"))];
    if (slugs.length === 0) return [];
    const page = await recipesRepository.list({ slugs: slugs.slice(0, 50), limit: 50 });
    return page.recipes.map(toFavoriteRecipe);
  },
  /** Product ids of the user's latest order ("Commander à nouveau"). */
  async getRecentOrder() {
    const history = await fetch("/api/orders", { cache: "no-store" });
    if (!history.ok) return [];
    const entries: { data: Array<{ id: string }> } = await history.json();
    const latest = entries.data[0];
    if (!latest) return [];
    const detail = await fetch(`/api/orders/${encodeURIComponent(latest.id)}`, { cache: "no-store" });
    if (!detail.ok) return [];
    const order: { data: { items: Array<{ productId: string | null }> } } = await detail.json();
    return order.data.items.flatMap((item) => (item.productId ? [item.productId] : []));
  },
};

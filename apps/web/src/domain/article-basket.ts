import { getRecipeShops, getShopIngredientProducts, type Recipe } from "@/src/domain/recipe";
import { foldAccents } from "@/src/lib/text";

/** One tickable line of an article's shopping block — always a real, in-stock product. */
export interface ArticleBasketLine {
  key: string;
  productId: string;
  name: string;
  packagingLabel: string;
  price: number;
  imageUrl: string | null;
  stockQuantity?: number;
  storeSlug: string;
  storeName: string;
}

/** The cabas holds one shop, so the lines are grouped by shop. */
export interface ArticleBasketShop {
  slug: string;
  name: string;
  lines: ArticleBasketLine[];
}

/** Same shops, same order and same lines as the recipe page's shopping column. */
export function recipeBasketShops(recipe: Recipe): ArticleBasketShop[] {
  return getRecipeShops(recipe).map((shop) => ({
    ...shop,
    lines: getShopIngredientProducts(recipe, shop.slug).map(({ id, product }) => ({
      key: id,
      productId: product.id,
      name: product.name,
      packagingLabel: product.packagingLabel,
      price: product.price,
      imageUrl: product.imageUrl,
      stockQuantity: product.stockQuantity,
      storeSlug: product.storeSlug,
      storeName: product.storeName,
    })),
  }));
}

export interface CatalogMatch {
  id: string;
  name: string;
  packagingLabel: string;
  price: number;
  imageUrl: string | null;
  stockQuantity?: number;
  isOutOfStock?: boolean;
  storeSlug: string;
  storeName: string;
}

/**
 * For each shop, the cheapest in-stock product NAMED after each term (a mention
 * in a description is not the spice). The shop covering the most terms comes
 * first, then the order of `shopOrder` (nearest first).
 */
export function searchBasketShops(results: { term: string; products: CatalogMatch[] }[], shopOrder: string[]): ArticleBasketShop[] {
  const shops = new Map<string, ArticleBasketShop>();
  for (const { term, products } of results) {
    const wanted = foldAccents(term);
    const matches = products
      .filter((product) => !product.isOutOfStock && foldAccents(product.name).includes(wanted))
      .sort((a, b) => a.price - b.price);
    for (const product of matches) {
      const shop = shops.get(product.storeSlug) ?? { slug: product.storeSlug, name: product.storeName, lines: [] };
      shops.set(shop.slug, shop);
      if (shop.lines.some((line) => line.key === term)) continue;
      shop.lines.push({
        key: term,
        productId: product.id,
        name: product.name,
        packagingLabel: product.packagingLabel,
        price: product.price,
        imageUrl: product.imageUrl,
        stockQuantity: product.stockQuantity,
        storeSlug: product.storeSlug,
        storeName: product.storeName,
      });
    }
  }
  return [...shops.values()].sort((a, b) => b.lines.length - a.lines.length || shopOrder.indexOf(a.slug) - shopOrder.indexOf(b.slug));
}

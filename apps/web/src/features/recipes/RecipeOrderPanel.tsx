"use client";

import Link from "next/link";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { Recipe, RecipeIngredientProduct } from "@/src/domain/recipe";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

export interface RecipeOrderPanelProps {
  recipe: Recipe;
}

function searchHref(term: string): string {
  return `${routes.main.search}?q=${encodeURIComponent(term)}`;
}

/**
 * The recipe's shopping list. An ingredient linked to a real product that's
 * in stock goes straight into the cart at its live price (through the
 * shared add-to-cart hook, which asks before switching épicerie — the cart
 * holds one shop). Any other ingredient searches the épiceries' real
 * catalogs. No price is ever shown that doesn't come from a product row.
 */
export function RecipeOrderPanel({ recipe }: RecipeOrderPanelProps) {
  const { addToCart, dialog } = useAddProductToCart();

  function add(product: RecipeIngredientProduct) {
    addToCart({
      id: product.id,
      name: product.name,
      packagingLabel: product.packagingLabel,
      price: product.price,
      image: { src: product.imageUrl ?? undefined, alt: product.name },
      storeSlug: product.storeSlug,
      storeName: product.storeName,
      stockQuantity: product.stockQuantity,
    });
  }

  return (
    <Card variant="elevated" className="flex flex-col gap-4">
      <div>
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted-foreground">
          <Icon name="basket" size={14} /> Liste de courses
        </p>
        <p className="text-lg font-extrabold text-foreground-strong">
          Ingrédients · {recipe.servings} personne
          {recipe.servings > 1 ? "s" : ""}
        </p>
      </div>

      <ul className="flex flex-col gap-3 border-t border-border pt-3">
        {recipe.detail.ingredients.map((ingredient) => {
          const product = ingredient.product?.isAvailable
            ? ingredient.product
            : null;
          return (
            <li key={ingredient.id} className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-heading text-sm font-semibold text-foreground-strong">
                  {ingredient.label}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {ingredient.quantityLabel}
                </span>
                {product && (
                  <span className="block truncate text-xs text-muted-foreground">
                    <Link
                      href={routes.main.epicerieProduit(
                        product.storeSlug,
                        product.slug,
                      )}
                      className="font-semibold text-foreground-strong underline underline-offset-2"
                    >
                      {product.name}
                    </Link>{" "}
                    · {product.packagingLabel} · {product.storeName}
                  </span>
                )}
              </span>
              {product ? (
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-sm font-bold text-foreground-strong">
                    {formatPrice(product.price)}
                    {product.compareAtPrice != null && (
                      <span className="ml-1 text-xs font-medium text-muted-foreground line-through">
                        {formatPrice(product.compareAtPrice)}
                      </span>
                    )}
                  </span>
                  <Button
                    variant="primary-sm"
                    onClick={() => add(product)}
                    aria-label={`Ajouter ${product.name} au panier`}
                  >
                    Ajouter au panier
                  </Button>
                </span>
              ) : (
                <Link
                  href={searchHref(ingredient.label)}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-foreground-strong underline underline-offset-2"
                  aria-label={`Chercher « ${ingredient.label} » dans les épiceries`}
                >
                  <Icon name="search" size={12} decorative />
                  Trouver
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        Prix et disponibilité en temps réel de l&apos;épicerie. Les autres
        ingrédients sont recherchés dans le catalogue des épiceries.
      </p>
      {dialog}
    </Card>
  );
}

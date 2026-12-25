"use client";

import Link from "next/link";
import { useState } from "react";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductPrice } from "@/src/components/atoms/ProductPrice/ProductPrice";
import {
  getRecipeShops,
  getShopIngredientProducts,
  sumProductPrices,
  type Recipe,
  type RecipeIngredientProduct,
} from "@/src/domain/recipe";
import { type CartProductInput, useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { usePickupTime } from "@/src/hooks/usePickupTime";
import { useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { RecipeShopPicker } from "./RecipeShopPicker";

export interface RecipeOrderPanelProps {
  recipe: Recipe;
}

function searchHref(term: string): string {
  return `${routes.main.search}?q=${encodeURIComponent(term)}`;
}

function toCartInput(product: RecipeIngredientProduct, quantity: number): CartProductInput {
  return {
    id: product.id,
    name: product.name,
    packagingLabel: product.packagingLabel,
    price: product.price,
    image: { src: product.imageUrl ?? undefined, alt: product.name },
    storeSlug: product.storeSlug,
    storeName: product.storeName,
    quantity,
    stockQuantity: product.stockQuantity,
  };
}

/**
 * The recipe's shopping column. Ingredients linked to a product that one shop
 * has in stock are ticked by default (untick what you already own); the
 * subtotal and the "Ajouter au panier" button follow the ticks, at the live
 * product prices, and the shop is the one chosen above (the cabas holds one
 * shop, the shared hook asks before switching). Any other ingredient searches
 * the épiceries' real catalogs. No price is ever shown that doesn't come from
 * a product row. The portions can't be scaled: quantities are free text.
 */
export function RecipeOrderPanel({ recipe }: RecipeOrderPanelProps) {
  const { addManyToCart, dialog } = useAddProductToCart();
  const cart = useCartLinesState();
  const pickupTime = usePickupTime();
  const shops = getRecipeShops(recipe);
  const [pickedSlug, setPickedSlug] = useState<string | null>(null);
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());

  // The shop already in the cabas if it sells this recipe, else the best-covered one.
  const shopSlug = pickedSlug ?? shops.find((shop) => shop.slug === cart.storeSlug)?.slug ?? shops[0]?.slug ?? null;
  const buyable = shopSlug ? getShopIngredientProducts(recipe, shopSlug) : [];
  const buyableById = new Map(buyable.map((ingredient) => [ingredient.id, ingredient.product]));
  const selected = buyable.filter((ingredient) => !unticked.has(ingredient.id));
  const subtotal = sumProductPrices(selected.map((ingredient) => ingredient.product));
  const ingredientCount = recipe.detail.ingredients.length;

  function toggle(ingredientId: string) {
    setUnticked((current) => {
      const next = new Set(current);
      if (!next.delete(ingredientId)) next.add(ingredientId);
      return next;
    });
  }

  function addSelected() {
    // Two ingredients may point to the same product: one line, quantity 2.
    const lines = new Map<string, { product: RecipeIngredientProduct; quantity: number }>();
    for (const { product } of selected) {
      const line = lines.get(product.id);
      if (line) line.quantity += 1;
      else lines.set(product.id, { product, quantity: 1 });
    }
    addManyToCart([...lines.values()].map(({ product, quantity }) => toCartInput(product, quantity)));
  }

  return (
    <aside aria-label="Ingrédients de la recette" className="flex min-w-0 flex-col gap-5 bg-mk-page p-5 sm:p-6 lg:sticky lg:top-28">
      {shopSlug && (
        <div className="sm:px-3.5">
          <RecipeShopPicker shops={shops} selectedSlug={shopSlug} onSelect={setPickedSlug} />
        </div>
      )}

      <div>
        <h2 className="font-heading text-2xl leading-8 font-bold text-mk-brown">Ingrédients du Plat</h2>
        <p className="text-[11px] text-mk-muted">
          Pour {recipe.servings} personne{recipe.servings > 1 ? "s" : ""}
        </p>
      </div>

      {buyable.length > 0 && (
        <p className="flex items-center gap-2 bg-mk-blush px-3 py-2 text-xs text-mk-muted">
          <Icon name="check-circle" size={14} className="shrink-0" decorative />
          Déjà dans vos placards ? Décochez simplement l&apos;ingrédient pour le retirer du total.
        </p>
      )}

      {/* Scrolls inside the panel past ~7 rows (Figma), shrinking on short screens so the total and the button stay in view while the column sticks. */}
      <ul className="-mr-1 flex flex-col overflow-y-auto pr-1 lg:max-h-[max(14rem,min(29rem,calc(100vh-34rem)))]">
        {recipe.detail.ingredients.map((ingredient) => {
          const product = buyableById.get(ingredient.id) ?? null;
          const checkboxId = `recipe-ingredient-${ingredient.id}`;
          return (
            <li key={ingredient.id} className="flex items-start gap-3 px-2 py-3.5">
              {product ? (
                <Checkbox
                  id={checkboxId}
                  size={16}
                  className="mt-0.5"
                  checked={!unticked.has(ingredient.id)}
                  onChange={() => toggle(ingredient.id)}
                />
              ) : (
                <span aria-hidden className="mt-0.5 size-4 shrink-0 border border-dashed border-mk-check" />
              )}
              <div className="min-w-0 flex-1">
                <label htmlFor={product ? checkboxId : undefined} className="block text-sm leading-5 font-bold text-mk-brown">
                  {ingredient.label}
                </label>
                <span className="block text-[11px] text-mk-muted">{ingredient.quantityLabel}</span>
                {product && (
                  <span className="mt-0.5 block text-[11px] text-mk-muted">
                    <Link
                      href={routes.main.epicerieProduit(product.storeSlug, product.slug)}
                      className="font-semibold text-mk-brown underline underline-offset-2"
                    >
                      {product.name}
                    </Link>{" "}
                    · {product.packagingLabel}
                  </span>
                )}
              </div>
              {product ? (
                <ProductPrice price={product.price} compareAtPrice={product.compareAtPrice} size="sm" badge={false} />
              ) : (
                <Link
                  href={searchHref(ingredient.label)}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-mk-brown underline underline-offset-2"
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

      {buyable.length < ingredientCount && (
        <p className="text-[11px] leading-4 text-mk-muted">
          Prix et disponibilité en temps réel de l&apos;épicerie. Les autres ingrédients sont recherchés dans le catalogue des épiceries.
        </p>
      )}

      {buyable.length > 0 && (
        <div className="flex flex-col gap-4 border-t border-mk-line/60 pt-5">
          <div className="flex items-end justify-between gap-3">
            <div className="text-xs text-mk-muted">
              <p>
                {selected.length} sur {ingredientCount} ingrédient{ingredientCount > 1 ? "s" : ""}
              </p>
              {selected.length === ingredientCount && (
                <p className="mt-0.5 flex items-center gap-1 font-semibold text-mk-forest">
                  <Icon name="check-circle" size={12} decorative />
                  Tous les éléments du plat réunis
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-mk-muted">Sous-total ingrédients</p>
              <p className="font-heading text-[28px] leading-9 font-bold text-mk-brown">{formatPrice(subtotal)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={addSelected}
            disabled={selected.length === 0}
            className="flex h-14 w-full items-center justify-center gap-2.5 bg-mk-brown text-[15px] font-bold text-white hover:bg-mk-cocoa disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="basket" size={18} decorative />
            Ajouter au panier ({formatPrice(subtotal)})
          </button>
          {/* The pickup delay comes from the platform rules; ordering goes straight to the épicerie. */}
          <ul className="grid grid-cols-2 gap-2 text-center text-[11px] text-mk-muted">
            <li className="flex flex-col items-center gap-1.5">
              <Icon name="clock" size={16} className="text-mk-brown" decorative />
              Prêt en {pickupTime}
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Icon name="location" size={16} className="text-mk-brown" decorative />
              Direct commerçant
            </li>
          </ul>
        </div>
      )}
      {dialog}
    </aside>
  );
}

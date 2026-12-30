"use client";

import { useState, type ReactNode } from "react";

import type { ArticleBasketLine, ArticleBasketShop } from "@/src/domain/article-basket";
import { sumProductPrices } from "@/src/domain/recipe";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { useCartLinesState } from "@/src/lib/cart/cart-lines.store";

export interface ArticleBasketState {
  shops: ArticleBasketShop[];
  shop: ArticleBasketShop;
  selectShop: (slug: string) => void;
  isTicked: (line: ArticleBasketLine) => boolean;
  toggle: (line: ArticleBasketLine) => void;
  selected: ArticleBasketLine[];
  total: number;
  addSelected: () => void;
  dialog: ReactNode;
}

/** The ticks shared by the sticky bar and the shopping block. Null when no shop sells anything. */
export function useArticleBasket(shops: ArticleBasketShop[]): ArticleBasketState | null {
  const { addManyToCart, dialog } = useAddProductToCart();
  const cart = useCartLinesState();
  const [pickedSlug, setPickedSlug] = useState<string | null>(null);
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());

  // The picked shop, else the one already in the cabas, else the best-covered one.
  const shop = shops.find((candidate) => candidate.slug === pickedSlug) ?? shops.find((candidate) => candidate.slug === cart.storeSlug) ?? shops[0];
  if (!shop) return null;

  const selected = shop.lines.filter((line) => !unticked.has(line.key));

  return {
    shops,
    shop,
    selectShop: setPickedSlug,
    isTicked: (line) => !unticked.has(line.key),
    toggle: (line) =>
      setUnticked((current) => {
        const next = new Set(current);
        if (!next.delete(line.key)) next.add(line.key);
        return next;
      }),
    selected,
    total: sumProductPrices(selected),
    addSelected: () => {
      // Two ingredients may point to the same product: one line, quantity 2.
      const byProduct = new Map<string, { line: ArticleBasketLine; quantity: number }>();
      for (const line of selected) {
        const known = byProduct.get(line.productId);
        if (known) known.quantity += 1;
        else byProduct.set(line.productId, { line, quantity: 1 });
      }
      addManyToCart(
        [...byProduct.values()].map(({ line, quantity }) => ({
          id: line.productId,
          name: line.name,
          packagingLabel: line.packagingLabel,
          price: line.price,
          image: { src: line.imageUrl ?? undefined, alt: line.name },
          storeSlug: line.storeSlug,
          storeName: line.storeName,
          quantity,
          stockQuantity: line.stockQuantity,
        })),
      );
    },
    dialog,
  };
}

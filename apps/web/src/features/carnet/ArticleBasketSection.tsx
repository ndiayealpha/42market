"use client";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { RecipeShopPicker } from "@/src/features/recipes/RecipeShopPicker";
import type { ArticleBasketConfig } from "@/src/domain/article";
import { formatPrice } from "@/src/lib/format";

import { ARTICLE_BASKET_ID } from "./ArticleBasketBar";
import type { ArticleBasketState } from "./useArticleBasket";

export interface ArticleBasketSectionProps {
  config: ArticleBasketConfig;
  servings?: number;
  basket: ArticleBasketState;
}

/** The article's shopping list: one tickable real product per line, at its live price. */
export function ArticleBasketSection({ config, servings, basket }: ArticleBasketSectionProps) {
  const { shops, shop, selectShop, isTicked, toggle, selected, total, addSelected } = basket;

  return (
    <section id={ARTICLE_BASKET_ID} aria-labelledby="article-basket-title" className="scroll-mt-44 border-t border-mk-line/60 pt-11">
      <p className="text-xs font-bold tracking-[0.1em] text-mk-muted uppercase">
        {config.kicker}
        {servings ? ` · ${servings} personne${servings > 1 ? "s" : ""}` : ""}
      </p>
      <h2 id="article-basket-title" className="mt-2 font-heading text-2xl leading-8 font-bold text-mk-brown">
        {config.heading} chez {shop.name}
      </h2>
      {shops.length > 1 ? (
        <div className="mt-3 max-w-sm">
          <RecipeShopPicker shops={shops} selectedSlug={shop.slug} onSelect={selectShop} />
        </div>
      ) : (
        // Every line is in stock: the list only holds what the shop can sell now.
        <p className="mt-3 text-xs font-semibold text-mk-forest">● En stock</p>
      )}

      <ul className="mt-6 border-t border-mk-line/40">
        {shop.lines.map((line) => {
          const id = `article-line-${line.key}`;
          return (
            <li key={line.key} className="flex min-h-[65px] items-center gap-3 border-b border-mk-line/40 py-3.5 sm:gap-4">
              <Checkbox id={id} size={18} className="-ml-px [&>span]:rounded-none" checked={isTicked(line)} onChange={() => toggle(line)} />
              <ProductImage src={line.imageUrl ?? undefined} alt="" aspectRatio="1/1" sizes="36px" className="w-9 shrink-0" />
              <label htmlFor={id} className="min-w-0 flex-1 text-sm font-medium text-mk-brown">
                {line.name} <span className="font-normal text-mk-muted">· {line.packagingLabel}</span>
              </label>
              <span className="shrink-0 pr-1 text-sm font-semibold text-mk-brown">{formatPrice(line.price)}</span>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 flex flex-wrap items-center justify-end gap-x-8 gap-y-4">
        <div className="text-right">
          <p className="text-xs text-mk-muted">
            Total {selected.length} {config.noun}
            {selected.length > 1 ? "s" : ""}
          </p>
          <p className="font-heading text-2xl leading-8 font-bold text-mk-brown">{formatPrice(total)}</p>
        </div>
        <button
          type="button"
          onClick={addSelected}
          disabled={selected.length === 0}
          className="flex h-11 w-48 items-center justify-center gap-2.5 bg-mk-cocoa text-sm font-bold text-white hover:bg-mk-brown disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="basket" size={18} decorative />
          Ajouter au cabas
        </button>
      </div>
    </section>
  );
}

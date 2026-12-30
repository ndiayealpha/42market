import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { ArticleBasketConfig } from "@/src/domain/article";
import { formatPrice } from "@/src/lib/format";

import type { ArticleBasketState } from "./useArticleBasket";

export const ARTICLE_BASKET_ID = "liste-ingredients";

export interface ArticleBasketBarProps {
  config: ArticleBasketConfig;
  servings?: number;
  basket: ArticleBasketState;
}

/** The sticky beige band under the header: what can be bought, from whom, in one click. */
export function ArticleBasketBar({ config, servings, basket }: ArticleBasketBarProps) {
  const { shop, selected, total, addSelected } = basket;
  const count = shop.lines.length;
  const summary =
    config.noun === "épice"
      ? `${shop.lines.map((line) => line.name).join(", ")} · chez ${shop.name}`
      : `${count} ${config.noun}${count > 1 ? "s" : ""} du terroir chez ${shop.name}`;

  return (
    <div className="sticky top-[var(--article-bar-top)] z-30 border-b border-mk-line/60 bg-mk-page">
      <div className="mx-auto flex min-h-16 max-w-[1008px] items-center gap-3 px-4 py-2">
        <span className="hidden size-9 shrink-0 items-center justify-center bg-mk-cocoa text-white sm:flex">
          <Icon name={config.noun === "épice" ? "basket" : "cooking"} size={18} decorative />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm leading-5 font-bold text-mk-brown">
            {config.name}
            {servings ? ` (${servings} personne${servings > 1 ? "s" : ""})` : ""}
          </p>
          <p className="truncate text-xs text-mk-muted">{summary}</p>
        </div>
        <a href={`#${ARTICLE_BASKET_ID}`} className="hidden shrink-0 items-center gap-3 px-4 text-sm font-semibold text-mk-brown hover:underline md:flex">
          Voir la liste
          <Icon name="arrow-right" size={14} className="rotate-90" decorative />
        </a>
        <button
          type="button"
          onClick={addSelected}
          disabled={selected.length === 0}
          className="flex h-10 shrink-0 items-center gap-2 bg-mk-cocoa px-3 text-sm font-bold text-white hover:bg-mk-brown disabled:cursor-not-allowed disabled:opacity-40 sm:px-5"
        >
          <Icon name="basket" size={18} decorative />
          <span>
            <span className="sr-only sm:not-sr-only">
              {selected.length === 1 ? `Ajouter 1 ${config.noun}` : `Ajouter les ${selected.length} ${config.noun}s`} ·{" "}
            </span>
            {formatPrice(total)}
          </span>
        </button>
      </div>
    </div>
  );
}

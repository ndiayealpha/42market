"use client";

import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { getRelatedArticles, type Article } from "@/src/domain/article";
import type { ArticleBasketShop } from "@/src/domain/article-basket";
import type { StorePromoSummary } from "@/src/domain/promotions";

import { AntiGaspiArticleBody } from "./AntiGaspiArticleBody";
import { ArticleBasketBar } from "./ArticleBasketBar";
import { ArticleBasketSection } from "./ArticleBasketSection";
import { ArticleBody } from "./ArticleBody";
import { ArticleDetailHeader } from "./ArticleDetailHeader";
import { ArticleDetailTopBar } from "./ArticleDetailTopBar";
import { ArticleRelatedSection } from "./ArticleRelatedSection";
import { PortraitArticleBody } from "./PortraitArticleBody";
import { useArticleBasket } from "./useArticleBasket";

export interface ArticleDetailTemplateProps {
  article: Article;
  allArticles: Article[];
  basketShops: ArticleBasketShop[];
  servings?: number;
  linkedStore: StorePromoSummary | null;
  now: Date;
}

/**
 * Figma "Article — Grand Dossier" (desktop 1440, square): rubric bar, sticky
 * shopping band, a 720px editorial column around a 976px hero, then the related
 * reads. The band and the list only exist when real products were found.
 */
export function ArticleDetailTemplate({ article, allArticles, basketShops, servings, linkedStore, now }: ArticleDetailTemplateProps) {
  const basket = useArticleBasket(basketShops);
  const config = article.basket;

  return (
    // `--article-bar-top` = the sticky header's height.
    <article className="mk-type-native mk-square [--article-bar-top:var(--article-header-mobile)] [--article-header-mobile:65px] md:[--article-bar-top:90px]">
      <ArticleDetailTopBar article={article} allArticles={allArticles} />
      {config && basket && <ArticleBasketBar config={config} servings={servings} basket={basket} />}

      <div className="px-4 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-[720px]">
          <ArticleDetailHeader article={article} />
        </div>

        <figure className="mx-auto mt-10 max-w-[976px]">
          <ProductImage src={article.heroImage.src} alt={article.heroImage.alt} aspectRatio="976/465" sizes="(min-width: 1024px) 976px, 100vw" priority />
          {article.heroCaption && (
            <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-mk-muted">
              <span>{article.heroCaption.quote}</span>
              <span className="font-semibold tracking-[0.05em] text-mk-brown uppercase">{article.heroCaption.credit}</span>
            </figcaption>
          )}
        </figure>

        {article.body ? (
          <div className="mx-auto flex max-w-[720px] flex-col gap-12 pt-12 pb-16">
            <ArticleBody blocks={article.body} />
            {config && basket && <ArticleBasketSection config={config} servings={servings} basket={basket} />}
          </div>
        ) : (
          <div className="mx-auto max-w-[976px] pt-12 pb-16">
            {article.kind === "portrait" && <PortraitArticleBody store={linkedStore} linkedProducts={article.linkedProducts ?? []} now={now} />}
            {article.kind === "anti-gaspi" && <AntiGaspiArticleBody flashProducts={article.linkedProducts ?? []} />}
          </div>
        )}
      </div>

      <ArticleRelatedSection relatedArticles={getRelatedArticles(article, allArticles)} />
      {basket?.dialog}
    </article>
  );
}

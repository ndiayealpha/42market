"use client";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { useArticle } from "@/src/hooks/useArticle";
import { useArticleBasketShops } from "@/src/hooks/useArticleBasketShops";
import { useArticles } from "@/src/hooks/useArticles";
import { useStorePromos } from "@/src/hooks/useStorePromos";

import { ArticleDetailTemplate } from "./ArticleDetailTemplate";

export interface ArticleDetailViewProps {
  slug: string;
  now: Date;
}

function ArticleDetailSkeleton() {
  return (
    <Container className="flex flex-col gap-6 py-6">
      <Skeleton height={60} radius="xl" />
      <Skeleton height={420} radius="2xl" />
    </Container>
  );
}

export function ArticleDetailView({ slug, now }: ArticleDetailViewProps) {
  const { article, isLoading, isError, refetch } = useArticle(slug);
  const { articles: allArticles } = useArticles();
  const basket = useArticleBasketShops(article);
  const { stores } = useStorePromos();

  const linkedProductStoreSlug = article?.linkedProducts?.[0]?.storeSlug;
  const linkedStore = linkedProductStoreSlug ? (stores.find((store) => store.slug === linkedProductStoreSlug) ?? null) : null;

  return (
    <AsyncSection isLoading={isLoading} isError={isError} onRetry={refetch} skeleton={<ArticleDetailSkeleton />}>
      {article && (
        <ArticleDetailTemplate
          key={article.slug}
          article={article}
          allArticles={allArticles}
          basketShops={basket.shops}
          servings={basket.servings}
          linkedStore={linkedStore}
          now={now}
        />
      )}
    </AsyncSection>
  );
}

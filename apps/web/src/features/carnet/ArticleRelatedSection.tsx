"use client";

import Link from "next/link";

import { RailArrows } from "@/src/components/organisms/Carousel/RailArrows";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import type { Article } from "@/src/domain/article";
import { routes } from "@/src/lib/routing/routes";

import { ArticleRelatedCard } from "./ArticleRelatedCard";

export interface ArticleRelatedSectionProps {
  relatedArticles: Article[];
}

/** "Poursuivre la lecture": the article's related reads on a full-width beige band. */
export function ArticleRelatedSection({ relatedArticles }: ArticleRelatedSectionProps) {
  const { containerRef, prev, next, canPrev, canNext } = useCarousel();
  if (relatedArticles.length === 0) return null;

  return (
    <section aria-labelledby="article-related-title" className="border-t border-mk-line/40 bg-mk-page/70 px-4 pt-16 pb-16 sm:px-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.1em] text-mk-muted uppercase">Carnet du Terroir</p>
          <h2 id="article-related-title" className="mt-2 font-heading text-2xl leading-8 font-bold text-mk-brown">
            Poursuivre la lecture
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <RailArrows
            ariaLabel="Articles liés"
            onPrev={prev}
            onNext={next}
            canPrev={canPrev}
            canNext={canNext}
            className="[&_button]:border [&_button]:border-mk-line/70 [&_button]:!bg-white"
          />
          <Link href={routes.main.carnet} className="pr-3 text-sm font-semibold text-mk-brown hover:underline">
            Tout le magazine →
          </Link>
        </div>
      </div>

      <div ref={containerRef} className="mt-7 flex snap-x snap-mandatory gap-8 overflow-x-auto [scrollbar-width:none]">
        {relatedArticles.map((article) => (
          <div key={article.id} className="w-[80%] shrink-0 snap-start sm:w-[calc((100%-2rem)/2)] lg:w-[calc((100%-4rem)/3)]">
            <ArticleRelatedCard article={article} />
          </div>
        ))}
      </div>
    </section>
  );
}

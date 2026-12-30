import Link from "next/link";

import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { getReadingMinutes, type Article } from "@/src/domain/article";
import { routes } from "@/src/lib/routing/routes";

export function ArticleRelatedCard({ article }: { article: Article }) {
  return (
    <Link href={routes.main.carnetArticle(article.slug)} className="group block">
      <ProductImage src={article.heroImage.src} alt="" aspectRatio="16/10" sizes="(min-width: 1024px) 430px, 80vw" />
      <p className="mt-4 text-xs font-bold tracking-[0.05em] text-mk-muted uppercase">
        {article.cardLabel} · {getReadingMinutes(article)} min
      </p>
      <h3 className="mt-2 font-heading text-base font-bold text-mk-brown group-hover:underline">{article.cardTitle}</h3>
      <p className="mt-1.5 max-w-[360px] text-xs leading-5 text-mk-muted">{article.teaser}</p>
    </Link>
  );
}

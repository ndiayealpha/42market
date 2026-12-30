import Link from "next/link";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { ARTICLE_KIND_CONFIG, getArticlesByKind, type Article, type ArticleKind } from "@/src/domain/article";
import { routes } from "@/src/lib/routing/routes";

/** The mockup's tab order. */
const TABS: (ArticleKind | "all")[] = ["all", "recette", "anti-gaspi", "guide", "portrait"];

function listingHref(kind: ArticleKind | "all"): string {
  return kind === "all" ? routes.main.carnet : `${routes.main.carnet}?cat=${kind}`;
}

export interface ArticleDetailTopBarProps {
  article: Article;
  allArticles: Article[];
}

/** Breadcrumb on the left, the carnet's rubrics (filtered listing) on the right. */
export function ArticleDetailTopBar({ article, allArticles }: ArticleDetailTopBarProps) {
  return (
    <div className="flex flex-col gap-2 border-b border-mk-line/40 px-4 py-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
      <Breadcrumb
        className="min-w-0 [&_ol]:gap-x-4 [&_li]:gap-4 [&_ol]:text-mk-muted [&_span[aria-current]]:font-bold [&_span[aria-current]]:text-mk-brown"
        separator={<span aria-hidden>/</span>}
        items={[
          { label: "Carnet du Terroir", href: routes.main.carnet },
          { label: ARTICLE_KIND_CONFIG[article.kind].label, href: listingHref(article.kind) },
          { label: article.breadcrumbTitle },
        ]}
      />
      <nav aria-label="Rubriques du carnet" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
        {TABS.map((kind) => {
          const count = getArticlesByKind(allArticles, kind).length;
          if (count === 0) return null;
          const isActive = kind === article.kind;
          return (
            <Link
              key={kind}
              href={listingHref(kind)}
              aria-current={isActive ? "true" : undefined}
              className={`flex h-[30px] shrink-0 items-center border px-2.5 text-xs font-medium whitespace-nowrap ${
                isActive ? "border-mk-cocoa bg-mk-cocoa text-white" : "border-mk-line/60 bg-white text-mk-cocoa hover:bg-mk-page"
              }`}
            >
              {kind === "all" ? "Tous les articles" : ARTICLE_KIND_CONFIG[kind].label} ({count})
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

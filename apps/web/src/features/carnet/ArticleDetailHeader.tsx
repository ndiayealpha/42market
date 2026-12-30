import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { getReadingMinutes, type Article } from "@/src/domain/article";
import { formatLongDate } from "@/src/lib/format";

import { ArticleActionBar } from "./ArticleActionBar";
import { RichTextRuns } from "./ArticleBody";

export interface ArticleDetailHeaderProps {
  article: Article;
}

/** Kicker, title, lead and author, in the narrow editorial column. */
export function ArticleDetailHeader({ article }: ArticleDetailHeaderProps) {
  return (
    <header>
      <div className="flex items-center justify-between gap-3">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold tracking-[0.1em] text-mk-muted uppercase">
          <span className="font-bold text-mk-brown">{article.tags.join(" · ")} ·</span>
          <span>{getReadingMinutes(article)} min de lecture ·</span>
          <span>{formatLongDate(article.publishedAtIso.slice(0, 10))}</span>
        </p>
        <ArticleActionBar />
      </div>

      <h1 className="mt-6 text-2xl leading-8 font-bold tracking-[-0.025em] text-mk-brown sm:text-[32px] sm:leading-[48px]">{article.title}</h1>
      <p className="mt-6 text-base leading-7 text-mk-slate sm:text-lg">{article.lead ? <RichTextRuns text={article.lead} /> : article.excerpt}</p>

      <div className="mt-6 flex items-center gap-3.5 border-t border-mk-line/40 pt-4">
        <Avatar src={article.author.avatarUrl} name={article.author.name} size={44} />
        <div>
          <p className="text-sm leading-5 font-bold text-mk-brown">Par {article.author.name}</p>
          <p className="text-xs text-mk-muted">{article.author.role}</p>
        </div>
      </div>
    </header>
  );
}

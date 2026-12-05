import type { PublicReviewDto } from "@42markets/contracts";

import { formatLongDate } from "@/src/lib/format";

import { Stars } from "./Stars";

export interface ReviewItemProps {
  review: PublicReviewDto;
  /** Shown above the reply: the shop's name. */
  shopName: string;
  /** Extra line under the header (back-office: order reference, visibility). */
  meta?: React.ReactNode;
  children?: React.ReactNode;
}

/** One review as everyone sees it: author (first name + initial), stars, comment, the shop's answer. */
export function ReviewItem({ review, shopName, meta, children }: ReviewItemProps) {
  return (
    <article className="flex flex-col gap-2 border-b border-border py-4 last:border-b-0">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-foreground-strong">{review.authorName}</p>
        <span className="text-xs text-muted-foreground">{formatLongDate(review.createdAtIso)}</span>
      </header>
      <p className="flex items-center gap-2">
        <Stars value={review.rating} />
        <span className="sr-only">Note : {review.rating} sur 5</span>
      </p>
      {meta}
      {review.comment && <p className="whitespace-pre-line text-sm text-foreground">{review.comment}</p>}
      {review.merchantReply && (
        <div className="ml-4 rounded-lg border-l-2 border-border bg-surface-subtle px-3 py-2">
          <p className="text-xs font-bold text-foreground-strong">Réponse de {shopName}</p>
          <p className="whitespace-pre-line text-sm text-foreground">{review.merchantReply.text}</p>
        </div>
      )}
      {children}
    </article>
  );
}

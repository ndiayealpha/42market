"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatRating, formatReviewCount } from "@/src/domain/reviews";
import { useSession } from "@/src/features/auth/hooks/session-provider";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { Stars } from "@/src/features/reviews/Stars";
import { useRecipeReviews } from "@/src/hooks/useRecipeReviews";
import { useSignInRedirect } from "@/src/hooks/useSignInRedirect";
import { formatRelativeTime } from "@/src/lib/format";

import { RecipeReviewForm } from "./RecipeReviewForm";

export interface RecipeReviewsSectionProps {
  recipeSlug: string;
  recipeTitle: string;
}

/** "Camille D." -> "CD". */
function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? `${words[0][0]}${words[words.length - 1][0]}` : (words[0]?.slice(0, 2) ?? "");
  return letters.toUpperCase();
}

/**
 * "Commentaires clients": the recipe's real reviews (rating, average, newest
 * first) with "Donner mon avis" for a signed-in customer. The rating and the
 * list appear with the first real review; before that, an invitation to write it.
 */
export function RecipeReviewsSection({ recipeSlug, recipeTitle }: RecipeReviewsSectionProps) {
  const { isAuthenticated } = useSession();
  const signIn = useSignInRedirect();
  const reviews = useRecipeReviews(recipeSlug);
  const [isWriting, setIsWriting] = useState(false);
  // Computed once: this only renders after the recipe was fetched client-side.
  const [now] = useState(() => new Date());

  if (reviews.isLoading || reviews.isError) return null;
  const hasReviews = reviews.reviewCount > 0 && reviews.ratingAverage !== null;

  return (
    <section aria-labelledby="recipe-reviews-title" className="flex flex-col gap-6 bg-white p-5 shadow-card sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h2 id="recipe-reviews-title" className="font-heading text-2xl font-bold text-mk-brown">
            Commentaires clients
          </h2>
          {hasReviews && (
            <div className="flex items-center gap-3">
              <span className="font-heading text-2xl font-bold text-mk-brown">{formatRating(reviews.ratingAverage ?? 0)}</span>
              <div>
                <Stars value={reviews.ratingAverage ?? 0} size={14} />
                <p className="text-[11px] text-mk-muted">Basé sur {formatReviewCount(reviews.reviewCount)}</p>
                <span className="sr-only">Note moyenne : {formatRating(reviews.ratingAverage ?? 0)} sur 5</span>
              </div>
            </div>
          )}
        </div>
        {!isWriting && (
          <button
            type="button"
            onClick={isAuthenticated ? () => setIsWriting(true) : signIn}
            className="text-sm font-bold text-warning hover:underline"
          >
            Donner mon avis
          </button>
        )}
      </div>

      {isWriting && <RecipeReviewForm recipeSlug={recipeSlug} recipeTitle={recipeTitle} onDone={() => setIsWriting(false)} />}

      {hasReviews ? (
        <>
          <ul className="flex flex-col gap-6">
            {reviews.reviews.map((review, index) => (
              <li key={review.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${index % 2 === 0 ? "bg-mk-cocoa" : "bg-mk-olive-ink"}`}
                    >
                      {initialsOf(review.authorName)}
                    </span>
                    <p className="truncate text-sm font-bold text-mk-brown">{review.authorName}</p>
                    <Stars value={review.rating} size={12} />
                    <span className="sr-only">Note : {review.rating} sur 5</span>
                  </div>
                  <span className="shrink-0 text-xs text-mk-muted">{formatRelativeTime(review.createdAtIso, now)}</span>
                </div>
                {review.comment && <p className="text-sm leading-6 whitespace-pre-line text-mk-slate sm:pl-10">« {review.comment} »</p>}
              </li>
            ))}
          </ul>
          <LoadMore
            displayedCount={reviews.reviews.length}
            totalCount={reviews.totalCount}
            hasMore={reviews.hasNextPage}
            isLoading={reviews.isFetchingNextPage}
            isError={reviews.isFetchNextPageError}
            onLoadMore={reviews.fetchNextPage}
            summaryLabel={`${reviews.reviews.length} avis affiché${reviews.reviews.length > 1 ? "s" : ""} sur ${reviews.totalCount}.`}
            loadMoreLabel="Afficher plus d'avis"
          />
        </>
      ) : (
        !isWriting && (
          <p className="flex items-center gap-2 text-sm text-mk-muted">
            <Icon name="star" size={16} className="text-border" decorative />
            Soyez le premier à donner votre avis.
          </p>
        )
      )}
    </section>
  );
}

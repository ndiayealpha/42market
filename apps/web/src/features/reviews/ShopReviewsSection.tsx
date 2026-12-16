"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { SectionHeader } from "@/src/components/molecules/SectionHeader/SectionHeader";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { formatRating, formatReviewCount } from "@/src/domain/reviews";
import { reviewsRepository } from "@/src/services/reviews.repository";

import { ReviewItem } from "./ReviewItem";
import { Stars } from "./Stars";

export interface ShopReviewsSectionProps {
  slug: string;
  shopName: string;
  /** In-page anchor ("★ 4,8 (124)" links to it) — the store page renders its mobile and desktop layouts side by side, each with its own. */
  anchorId?: string;
}

/**
 * "Avis clients" on the shop page — published reviews of customers who
 * collected an order here, newest first, 5 at a time. Hidden entirely
 * while the shop has none (no empty "0 avis" block).
 */
export function ShopReviewsSection({ slug, shopName, anchorId = "avis-clients" }: ShopReviewsSectionProps) {
  const query = useInfiniteQuery({
    queryKey: ["shop-reviews", slug],
    queryFn: ({ pageParam }) => reviewsRepository.getShopReviews(slug, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  const first = query.data?.pages[0];
  if (!first || first.reviewCount === 0) return null;
  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];

  return (
    <section id={anchorId} aria-label="Avis clients" className="flex scroll-mt-24 flex-col gap-3">
      <SectionHeader title="Avis clients" />
      <p className="flex flex-wrap items-center gap-2 text-sm text-foreground-strong">
        <span className="text-2xl font-extrabold">{formatRating(first.rating)}</span>
        <Stars value={first.rating} size={18} />
        <span className="text-muted-foreground">
          {formatReviewCount(first.reviewCount)} de clients ayant retiré une commande
        </span>
      </p>
      <div className="rounded-xl border border-border px-4">
        {reviews.map((review) => (
          <ReviewItem key={review.id} review={review} shopName={shopName} />
        ))}
      </div>
      <LoadMore
        displayedCount={reviews.length}
        totalCount={first.totalCount}
        hasMore={Boolean(query.hasNextPage)}
        isLoading={query.isFetchingNextPage}
        isError={query.isFetchNextPageError}
        onLoadMore={() => query.fetchNextPage()}
        summaryLabel={`${reviews.length} avis affiché${reviews.length > 1 ? "s" : ""} sur ${first.totalCount}.`}
        loadMoreLabel="Afficher plus d'avis"
      />
    </section>
  );
}

"use client";

import type { AdminReviewDto, AdminReviewsPageResponse, ReviewStatusDto } from "@42markets/contracts";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { ReviewItem } from "@/src/features/reviews/ReviewItem";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

type Filter = "ALL" | ReviewStatusDto;
const FILTER_LABELS: Record<Filter, string> = { ALL: "Tous", PUBLISHED: "Publiés", HIDDEN: "Masqués" };

/** Moderation: recent reviews, newest first; a hidden review is kept but no longer shown nor counted in the shop's rating. */
export function AdminReviewsView() {
  const [filter, setFilter] = useState<Filter>("ALL");
  const queryClient = useQueryClient();
  const toast = useToast();
  const reviews = useInfiniteQuery({
    queryKey: ["admin", "reviews", filter],
    queryFn: ({ pageParam }) => adminApi<AdminReviewsPageResponse>(`reviews?cursor=${pageParam}${filter === "ALL" ? "" : `&status=${filter}`}`),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const loaded = reviews.data?.pages.flatMap((page) => page.reviews) ?? [];
  const totalCount = reviews.data?.pages[0]?.totalCount ?? 0;
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReviewStatusDto }) => adminApi<AdminReviewDto>(`reviews/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } }),
    onSuccess: (review) => {
      toast.show(review.status === "HIDDEN" ? "Avis masqué." : "Avis republié.", "success");
      queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-2xl font-extrabold text-foreground-strong">Avis clients</h1>
      <div role="tablist" aria-label="Statut" className="flex gap-2">
        {(Object.keys(FILTER_LABELS) as Filter[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={tab === filter}
            onClick={() => setFilter(tab)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === filter ? "bg-foreground-strong text-white" : "bg-catalog-chip text-foreground"}`}
          >
            {FILTER_LABELS[tab]}
          </button>
        ))}
      </div>
      {reviews.isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}
      {reviews.isError && <p role="alert" className="text-sm text-danger">Impossible de charger les avis.</p>}
      {reviews.isSuccess && loaded.length === 0 && <p className="text-sm text-muted-foreground">Aucun avis ici.</p>}
      {loaded.length > 0 && (
        <div className="rounded-xl border border-border bg-surface px-4">
          {loaded.map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              shopName={review.shop.name}
              meta={
                <p className="text-xs text-muted-foreground">
                  <Link href={routes.main.epicerieDetail(review.shop.slug)} className="font-semibold underline">
                    {review.shop.name}
                  </Link>{" "}
                  · Commande {review.orderReference}
                  {review.status === "HIDDEN" && <span className="font-semibold text-danger"> · Masqué</span>}
                </p>
              }
            >
              <Button
                variant="soft"
                className="w-fit"
                disabled={setStatus.isPending}
                onClick={() => setStatus.mutate({ id: review.id, status: review.status === "HIDDEN" ? "PUBLISHED" : "HIDDEN" })}
              >
                {review.status === "HIDDEN" ? "Republier" : "Masquer"}
              </Button>
            </ReviewItem>
          ))}
        </div>
      )}
      <LoadMore
        displayedCount={loaded.length}
        totalCount={totalCount}
        hasMore={Boolean(reviews.hasNextPage)}
        isLoading={reviews.isFetchingNextPage}
        isError={reviews.isFetchNextPageError}
        onLoadMore={() => reviews.fetchNextPage()}
        summaryLabel={`${loaded.length} avis affiché${loaded.length > 1 ? "s" : ""} sur ${totalCount}.`}
        loadMoreLabel="Afficher plus d'avis"
      />
    </div>
  );
}

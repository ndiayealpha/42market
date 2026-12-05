"use client";

import { REVIEW_RULES, type MerchantReviewDto, type MerchantReviewsPageResponse } from "@42markets/contracts";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { Textarea } from "@/src/components/atoms/Textarea/Textarea";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { MerchantPageHeader } from "@/src/features/merchant-dashboard/MerchantPageHeader";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { formatRating, formatReviewCount } from "@/src/domain/reviews";
import { merchantApi } from "@/src/lib/backend/merchant-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { ReviewItem } from "./ReviewItem";
import { Stars } from "./Stars";

const REVIEWS_KEY = ["merchant-reviews"] as const;

/** The shop's customer reviews (hidden ones flagged), each answerable once — the answer is public. */
export function MerchantReviewsView() {
  const query = useInfiniteQuery({
    queryKey: REVIEWS_KEY,
    queryFn: ({ pageParam }) => merchantApi<MerchantReviewsPageResponse>(`reviews?cursor=${pageParam}&limit=10`),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const first = query.data?.pages[0];
  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];

  return (
    <Container className="flex flex-col gap-4 py-2 md:mx-auto md:max-w-3xl">
      <MerchantPageHeader title="Avis clients" backHref={routes.commercant.root} />

      <AsyncSection
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => query.refetch()}
        skeleton={<Skeleton width="100%" height={160} radius="xl" />}
      >
        {first && first.totalCount === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            Aucun avis pour l&apos;instant. Les clients peuvent noter votre épicerie après avoir retiré une commande.
          </p>
        ) : (
          first && (
            <>
              <p className="flex flex-wrap items-center gap-2 text-sm text-foreground-strong">
                {first.reviewCount > 0 && (
                  <>
                    <span className="text-2xl font-extrabold">{formatRating(first.rating)}</span>
                    <Stars value={first.rating} size={18} />
                  </>
                )}
                <span className="text-muted-foreground">
                  {formatReviewCount(first.reviewCount)} publié{first.reviewCount > 1 ? "s" : ""}
                  {first.unansweredCount > 0 && ` · ${first.unansweredCount} sans réponse`}
                </span>
              </p>
              <div className="rounded-xl border border-border px-4">
                {reviews.map((review) => (
                  <MerchantReviewRow key={review.id} review={review} />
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
            </>
          )
        )}
      </AsyncSection>
    </Container>
  );
}

function MerchantReviewRow({ review }: { review: MerchantReviewDto }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [isReplying, setIsReplying] = useState(false);
  const [reply, setReply] = useState("");

  const send = useMutation({
    mutationFn: () => merchantApi<MerchantReviewDto>(`reviews/${encodeURIComponent(review.id)}/reply`, { method: "POST", body: { reply } }),
    onSuccess: () => {
      toast.show("Réponse publiée.", "success");
      setIsReplying(false);
      queryClient.invalidateQueries({ queryKey: REVIEWS_KEY });
    },
    onError: (error) => toast.show(error.message, "error"),
  });

  return (
    <ReviewItem
      review={review}
      shopName="votre épicerie"
      meta={
        <p className="text-xs text-muted-foreground">
          Commande {review.orderReference}
          {review.status === "HIDDEN" && " · Masqué par l'équipe 42 Markets (n'apparaît pas sur votre page)"}
        </p>
      }
    >
      {!review.merchantReply && review.status === "PUBLISHED" && !isReplying && (
        <Button variant="soft" className="w-fit" onClick={() => setIsReplying(true)}>
          Répondre
        </Button>
      )}
      {isReplying && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (reply.trim()) send.mutate();
          }}
        >
          <label className="flex flex-col gap-1 text-sm font-semibold text-foreground-strong">
            Votre réponse (publique, une seule fois)
            <Textarea variant="bordered" rows={3} maxLength={REVIEW_RULES.replyMaxLength} value={reply} onChange={(event) => setReply(event.target.value)} disabled={send.isPending} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant="primary-md" disabled={send.isPending || !reply.trim()} aria-busy={send.isPending}>
              {send.isPending ? "Envoi…" : "Publier la réponse"}
            </Button>
            <Button variant="soft" onClick={() => setIsReplying(false)} disabled={send.isPending}>
              Annuler
            </Button>
          </div>
        </form>
      )}
    </ReviewItem>
  );
}

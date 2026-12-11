"use client";

import { REVIEW_RULES, type OrderReviewResponse } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Textarea } from "@/src/components/atoms/Textarea/Textarea";
import { validateReviewDraft } from "@/src/domain/reviews";
import { useToast } from "@/src/providers/toast-provider";
import { reviewsRepository } from "@/src/services/reviews.repository";

import { Stars } from "./Stars";
import { StarRatingInput } from "./StarRatingInput";

export interface OrderReviewCardProps {
  orderId: string;
  /** Only a collected order can be reviewed — nothing is shown (nor fetched) before. */
  isCollected: boolean;
}

const reviewQueryKey = (orderId: string) => ["orders", orderId, "review"] as const;

/**
 * "Donner mon avis" on a collected order: stars + optional comment, saved
 * with apps/api (one review per order, editable for a few weeks). Once
 * saved, shows the review — and the shop's answer when there is one.
 */
export function OrderReviewCard({ orderId, isCollected }: OrderReviewCardProps) {
  const query = useQuery({
    queryKey: reviewQueryKey(orderId),
    queryFn: () => reviewsRepository.getOrderReview(orderId),
    enabled: isCollected,
  });

  if (!isCollected || !query.data?.canReview) return null;
  return <OrderReviewCardContent orderId={orderId} data={query.data} />;
}

function OrderReviewCardContent({ orderId, data }: { orderId: string; data: OrderReviewResponse }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const review = data.review;
  const [isEditing, setIsEditing] = useState(review === null);
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => reviewsRepository.saveOrderReview(orderId, { rating, comment: comment.trim() || null }),
    onSuccess: (saved) => {
      queryClient.setQueryData(reviewQueryKey(orderId), saved);
      setIsEditing(false);
      toast.show("Merci pour votre avis !", "success");
    },
    onError: (failure) => setError(failure.message),
  });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateReviewDraft({ rating, comment });
    setError(problem);
    if (!problem) save.mutate();
  }

  if (review && !isEditing) {
    return (
      <Card variant="outlined" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-foreground-strong">Votre avis sur {data.shopName}</p>
          {review.canEdit && (
            <Button variant="soft" onClick={() => setIsEditing(true)}>
              Modifier
            </Button>
          )}
        </div>
        <p className="flex items-center gap-2">
          <Stars value={review.rating} />
          <span className="sr-only">Votre note : {review.rating} sur 5</span>
        </p>
        {review.comment && <p className="whitespace-pre-line text-sm text-foreground">{review.comment}</p>}
        {review.status === "HIDDEN" && <p className="text-xs text-muted-foreground">Cet avis a été masqué par l&apos;équipe 42 Markets.</p>}
        {review.merchantReply && (
          <div className="rounded-lg border-l-2 border-border bg-surface-subtle px-3 py-2">
            <p className="text-xs font-bold text-foreground-strong">Réponse de {data.shopName}</p>
            <p className="whitespace-pre-line text-sm text-foreground">{review.merchantReply.text}</p>
          </div>
        )}
      </Card>
    );
  }

  return (
    <Card variant="outlined">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
        <div>
          <h2 className="font-heading text-lg font-bold text-foreground-strong">Donner mon avis sur {data.shopName}</h2>
          <p className="text-sm text-muted-foreground">Votre avis est publié sur la page de l&apos;épicerie avec votre prénom et l&apos;initiale de votre nom.</p>
        </div>
        <StarRatingInput value={rating} onChange={setRating} disabled={save.isPending} />
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground-strong">
          Votre commentaire (facultatif)
          <Textarea
            variant="bordered"
            rows={4}
            maxLength={REVIEW_RULES.commentMaxLength}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Accueil, fraîcheur, préparation de la commande…"
            disabled={save.isPending}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary-md" disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? "Envoi…" : review ? "Enregistrer" : "Publier mon avis"}
          </Button>
          {review && (
            <Button variant="soft" onClick={() => setIsEditing(false)} disabled={save.isPending}>
              Annuler
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

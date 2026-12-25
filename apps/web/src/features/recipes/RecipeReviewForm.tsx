"use client";

import { REVIEW_RULES } from "@42markets/contracts";
import { useState } from "react";

import { Textarea } from "@/src/components/atoms/Textarea/Textarea";
import { validateReviewDraft } from "@/src/domain/reviews";
import { useSubmitRecipeReview } from "@/src/hooks/useRecipeReviews";
import { StarRatingInput } from "@/src/features/reviews/StarRatingInput";
import { useToast } from "@/src/providers/toast-provider";

export interface RecipeReviewFormProps {
  recipeSlug: string;
  recipeTitle: string;
  onDone: () => void;
}

/** "Donner mon avis" for a signed-in customer: stars + optional comment. One review per recipe — sending again replaces it. */
export function RecipeReviewForm({ recipeSlug, recipeTitle, onDone }: RecipeReviewFormProps) {
  const toast = useToast();
  const submit = useSubmitRecipeReview(recipeSlug);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateReviewDraft({ rating, comment });
    setError(problem);
    if (problem) return;
    submit.mutate(
      { rating, comment: comment.trim() || null },
      {
        onSuccess: () => {
          toast.show("Merci pour votre avis !", "success");
          onDone();
        },
        onError: (failure) => setError(failure.message),
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 border border-mk-line/60 bg-mk-page p-4 sm:p-5">
      <div>
        <h3 className="font-heading text-base font-bold text-mk-brown">Votre avis sur {recipeTitle}</h3>
        <p className="text-xs text-mk-muted">Publié avec votre prénom et l&apos;initiale de votre nom. Vous pourrez le modifier en le renvoyant.</p>
      </div>
      <StarRatingInput value={rating} onChange={setRating} disabled={submit.isPending} />
      <label className="flex flex-col gap-1 text-sm font-semibold text-mk-brown">
        Votre commentaire (facultatif)
        <Textarea
          rows={4}
          maxLength={REVIEW_RULES.commentMaxLength}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Le goût, la facilité, les ingrédients trouvés en rayon…"
          disabled={submit.isPending}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={submit.isPending}
          aria-busy={submit.isPending}
          className="h-10 bg-mk-brown px-5 text-sm font-bold text-white hover:bg-mk-cocoa disabled:opacity-50"
        >
          {submit.isPending ? "Envoi…" : "Publier mon avis"}
        </button>
        <button type="button" onClick={onDone} disabled={submit.isPending} className="h-10 border border-mk-line bg-white px-5 text-sm font-semibold text-mk-brown hover:bg-mk-page">
          Annuler
        </button>
      </div>
    </form>
  );
}

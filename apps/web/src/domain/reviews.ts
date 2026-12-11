import { REVIEW_RULES } from "@42markets/contracts";

/** "4,5" — French decimal, one digit. */
export function formatRating(rating: number): string {
  return rating.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** "1 avis" / "12 avis" — "avis" is invariable. */
export function formatReviewCount(count: number): string {
  return `${count} avis`;
}

const RATING_LABELS: Record<number, string> = { 1: "Décevant", 2: "Moyen", 3: "Bien", 4: "Très bien", 5: "Excellent" };

/** The word shown next to the stars while choosing a rating. */
export function ratingLabel(rating: number): string {
  return RATING_LABELS[rating] ?? "";
}

/** Client-side check before sending — the API applies the same rules. */
export function validateReviewDraft(draft: { rating: number; comment: string }): string | null {
  if (!Number.isInteger(draft.rating) || draft.rating < REVIEW_RULES.minRating || draft.rating > REVIEW_RULES.maxRating) return "Choisissez une note de 1 à 5 étoiles.";
  if (draft.comment.trim().length > REVIEW_RULES.commentMaxLength) return `${REVIEW_RULES.commentMaxLength} caractères maximum.`;
  return null;
}

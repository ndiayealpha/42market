"use client";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ratingLabel } from "@/src/domain/reviews";

export interface StarRatingInputProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** Five radio buttons drawn as stars — keyboard: Tab to the group, arrows to change. */
export function StarRatingInput({ value, onChange, disabled = false }: StarRatingInputProps) {
  return (
    <fieldset className="flex flex-col gap-1" disabled={disabled}>
      <legend className="text-sm font-semibold text-foreground-strong">Votre note</legend>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <label key={star} className="cursor-pointer has-[:focus-visible]:rounded has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foreground-strong">
              <input
                type="radio"
                name="review-rating"
                value={star}
                checked={value === star}
                onChange={() => onChange(star)}
                className="sr-only"
                aria-label={`${star} étoile${star > 1 ? "s" : ""} sur 5 — ${ratingLabel(star)}`}
              />
              <Icon name="star" size={30} className={star <= value ? "text-warning" : "text-border"} decorative />
            </label>
          ))}
        </div>
        <span aria-live="polite" className="text-sm font-semibold text-muted-foreground">
          {ratingLabel(value)}
        </span>
      </div>
    </fieldset>
  );
}

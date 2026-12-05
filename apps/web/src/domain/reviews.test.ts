import { describe, expect, it } from "vitest";

import { formatRating, formatReviewCount, ratingLabel, validateReviewDraft } from "./reviews";

describe("reviews domain", () => {
  it("formats the rating the French way", () => {
    expect(formatRating(4.5)).toBe("4,5");
    expect(formatRating(5)).toBe("5,0");
    expect(formatReviewCount(1)).toBe("1 avis");
    expect(formatReviewCount(12)).toBe("12 avis");
  });

  it("labels each star count", () => {
    expect(ratingLabel(5)).toBe("Excellent");
    expect(ratingLabel(0)).toBe("");
  });

  it("validates a draft like the API does", () => {
    expect(validateReviewDraft({ rating: 0, comment: "" })).toBe("Choisissez une note de 1 à 5 étoiles.");
    expect(validateReviewDraft({ rating: 4, comment: "x".repeat(1001) })).toBe("1000 caractères maximum.");
    expect(validateReviewDraft({ rating: 4, comment: "  Très bon accueil  " })).toBeNull();
  });
});

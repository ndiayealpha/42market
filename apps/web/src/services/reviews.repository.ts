import type { OrderReviewResponse, ReviewRequest, ShopReviewsPageResponse } from "@42markets/contracts";

import { publicApiUrl } from "@/src/lib/backend/public-fetch";

/** Raised when the API refuses a review — `message` is its own French message. */
export class ReviewError extends Error {
  constructor(
    message: string,
    readonly code: string | undefined
  ) {
    super(message);
    this.name = "ReviewError";
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const json: { data?: T; message?: string; code?: string } = await response.json().catch(() => ({}));
  if (!response.ok) throw new ReviewError(json.message ?? "Une erreur est survenue. Réessayez dans un instant.", json.code);
  return json.data as T;
}

export const reviewsRepository = {
  /** A shop's published reviews, newest first. */
  async getShopReviews(slug: string, cursor = 0, limit = 5): Promise<ShopReviewsPageResponse> {
    const response = await fetch(publicApiUrl(`/shops/${encodeURIComponent(slug)}/reviews?cursor=${cursor}&limit=${limit}`), { cache: "no-store" });
    return readJson<ShopReviewsPageResponse>(response);
  },

  async getOrderReview(orderId: string): Promise<OrderReviewResponse> {
    return readJson<OrderReviewResponse>(await fetch(`/api/orders/${encodeURIComponent(orderId)}/review`, { cache: "no-store" }));
  },

  async saveOrderReview(orderId: string, input: ReviewRequest): Promise<OrderReviewResponse> {
    const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return readJson<OrderReviewResponse>(response);
  },
};

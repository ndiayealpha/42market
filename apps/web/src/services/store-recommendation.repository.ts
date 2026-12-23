import type { StoreRecommendationInput, StoreRecommendationResponse } from "@42markets/contracts";

export interface StoreRecommendationRepository {
  /** Persisted by apps/api (`store_recommendations`) and emailed to the team inbox — resolves once it is saved. */
  submit(input: StoreRecommendationInput): Promise<StoreRecommendationResponse>;
}

/** Carries the API's French message (e.g. rate limit) to the form. */
export class StoreRecommendationSubmitError extends Error {}

const FALLBACK_ERROR = "Une erreur est survenue. Réessayez dans un instant.";

export const storeRecommendationRepository: StoreRecommendationRepository = {
  async submit(input) {
    let response: Response;
    try {
      response = await fetch("/api/store-recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
    } catch {
      throw new StoreRecommendationSubmitError(FALLBACK_ERROR);
    }

    const json: { data?: StoreRecommendationResponse } = await response.json().catch(() => ({}));
    if (response.status === 429) throw new StoreRecommendationSubmitError("Trop d'envois. Patientez une minute avant de réessayer.");
    // The form already validates with the API's schema, so a 400 here is unexpected: never show the API's English "Validation failed.".
    if (!response.ok || !json.data) throw new StoreRecommendationSubmitError(FALLBACK_ERROR);

    return json.data;
  },
};

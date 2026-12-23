"use client";

import type { StoreRecommendationInput } from "@42markets/contracts";
import { useMutation } from "@tanstack/react-query";

import { storeRecommendationRepository } from "@/src/services/store-recommendation.repository";

export function useSubmitStoreRecommendation() {
  return useMutation({
    mutationFn: (input: StoreRecommendationInput) => storeRecommendationRepository.submit(input),
  });
}

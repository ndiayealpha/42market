"use client";

import type { RecipeReviewRequest } from "@42markets/contracts";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { recipesRepository } from "@/src/services/recipes.repository";

/** A recipe's published reviews, newest first, 5 at a time. */
export function useRecipeReviews(slug: string) {
  const query = useInfiniteQuery({
    queryKey: ["recipes", "reviews", slug],
    queryFn: ({ pageParam }) => recipesRepository.listReviews(slug, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const first = query.data?.pages[0];
  return {
    reviews: query.data?.pages.flatMap((page) => page.reviews) ?? [],
    ratingAverage: first?.ratingAverage ?? null,
    reviewCount: first?.reviewCount ?? 0,
    totalCount: first?.totalCount ?? 0,
    isLoading: query.isPending,
    isError: query.isError,
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    isFetchNextPageError: query.isFetchNextPageError,
    fetchNextPage: () => query.fetchNextPage(),
    refetch: query.refetch,
  };
}

/** Saves the signed-in customer's review, then refreshes the recipe (its rating) and its review list. */
export function useSubmitRecipeReview(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecipeReviewRequest) => recipesRepository.submitReview(slug, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recipes", "reviews", slug] });
      void queryClient.invalidateQueries({ queryKey: ["recipes", "detail", slug] });
      void queryClient.invalidateQueries({ queryKey: ["recipes", "list"] });
    },
  });
}

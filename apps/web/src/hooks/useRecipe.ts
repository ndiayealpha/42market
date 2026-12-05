"use client";

import { useQuery } from "@tanstack/react-query";

import { recipesRepository } from "@/src/services/recipes.repository";

/** `slug` null = no recipe to load (e.g. an article without a linked recipe). */
export function useRecipe(slug: string | null) {
  const query = useQuery({
    queryKey: ["recipes", "detail", slug],
    enabled: slug !== null,
    queryFn: () => recipesRepository.getBySlug(slug ?? ""),
  });
  return {
    recipe: query.data ?? null,
    isLoading: slug !== null && query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

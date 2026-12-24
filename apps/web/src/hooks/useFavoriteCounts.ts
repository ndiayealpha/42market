"use client";

import { useQueries } from "@tanstack/react-query";

import type { FavoriteKind, FavoritesCounts } from "@/src/domain/favorites";
import { useSession } from "@/src/features/auth";
import { favoritesRepository } from "@/src/services/favorites.repository";

import { favoritesKey } from "./useFavorites";

const KINDS: readonly FavoriteKind[] = ["product", "store", "recipe"];

/**
 * The 3 tab counts, derived from the very queries `useFavorites(kind)` uses
 * (same keys): no extra request when a page already loads the favorites, and
 * an optimistic toggle updates the count at once — no separate "counts"
 * query to keep in sync.
 */
export function useFavoriteCounts() {
  const { isAuthenticated } = useSession();
  const [products, stores, recipes] = useQueries({
    queries: KINDS.map((kind) => ({
      queryKey: favoritesKey(kind),
      queryFn: () => favoritesRepository.getFavoriteIds(kind),
      // Signed-in visitors only — the home shows these counts to everyone.
      enabled: isAuthenticated,
    })),
  });
  const all = [products, stores, recipes];
  // A cached set from before a sign-out must not show through.
  const sizeOf = (data: Set<string> | undefined) => (isAuthenticated ? (data?.size ?? 0) : 0);
  const counts: FavoritesCounts = { products: sizeOf(products.data), stores: sizeOf(stores.data), recipes: sizeOf(recipes.data) };
  return {
    counts,
    isLoading: isAuthenticated && all.some((query) => query.isPending),
    isError: isAuthenticated && all.some((query) => query.isError),
  };
}

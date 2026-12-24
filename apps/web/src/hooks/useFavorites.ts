"use client";

import { useQuery } from "@tanstack/react-query";

import type { FavoriteKind } from "@/src/domain/favorites";
import { useSession } from "@/src/features/auth";
import { favoritesRepository } from "@/src/services/favorites.repository";

function favoritesKey(kind: FavoriteKind) {
  return ["favorites", kind] as const;
}

const NO_FAVORITES: ReadonlySet<string> = new Set<string>();

/** Signed-in visitors only: an anonymous one has no favorites, so no request (it used to answer 401 on every page). */
export function useFavorites(kind: FavoriteKind = "product") {
  const { isAuthenticated } = useSession();
  const query = useQuery({
    queryKey: favoritesKey(kind),
    queryFn: () => favoritesRepository.getFavoriteIds(kind),
    enabled: isAuthenticated,
  });
  // A cached set from before a sign-out must not show through.
  return { favoriteIds: (isAuthenticated ? query.data : undefined) ?? (NO_FAVORITES as Set<string>), isLoading: isAuthenticated && query.isPending };
}

export { favoritesKey };

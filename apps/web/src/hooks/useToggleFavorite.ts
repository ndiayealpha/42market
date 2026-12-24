"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { FavoriteKind } from "@/src/domain/favorites";
import { isUnauthorized } from "@/src/lib/backend/request-error";
import { favoritesRepository } from "@/src/services/favorites.repository";
import { useToast } from "@/src/providers/toast-provider";

import { useSignInRedirect } from "./useSignInRedirect";

import { favoritesKey } from "./useFavorites";

/** Optimistic toggle with rollback on failure + toast feedback — shared by every `FavoriteButton` (store, product, or recipe). A visitor who isn't signed in is sent to the login page (and back). */
export function useToggleFavorite(kind: FavoriteKind = "product") {
  const queryClient = useQueryClient();
  const toast = useToast();
  const redirectToSignIn = useSignInRedirect();
  const key = favoritesKey(kind);

  return useMutation({
    mutationFn: ({ itemId, isFavorite }: { itemId: string; isFavorite: boolean }) =>
      favoritesRepository.setFavorite(itemId, isFavorite, kind),
    onMutate: async ({ itemId, isFavorite }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Set<string>>(key);
      const next = new Set(previous);
      if (isFavorite) next.add(itemId);
      else next.delete(itemId);
      queryClient.setQueryData(key, next);
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(key, context?.previous ?? new Set<string>());
      if (isUnauthorized(error)) {
        toast.show("Connectez-vous pour enregistrer vos favoris.", "info");
        redirectToSignIn();
        return;
      }
      toast.show("La mise à jour des favoris a échoué.", "error");
    },
    // The Favoris tab counts (`useFavoriteCounts`) derive from this same set: no separate refetch.
  });
}

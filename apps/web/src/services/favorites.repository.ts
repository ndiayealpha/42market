import type { FavoriteIdsResponse } from "@42markets/contracts";

import type { FavoriteKind } from "@/src/domain/favorites";

export interface FavoritesRepository {
  getFavoriteIds(kind?: FavoriteKind): Promise<Set<string>>;
  setFavorite(itemId: string, isFavorite: boolean, kind?: FavoriteKind): Promise<void>;
}

/** Real implementation — per-user now (the mock before this was a single `Set` shared by every signed-in session, a real bug). `GET/PUT/DELETE /api/favorites*`, thin Next.js routes proxying apps/api. */
export const favoritesRepository: FavoritesRepository = {
  async getFavoriteIds(kind = "product") {
    const response = await fetch(`/api/favorites?kind=${encodeURIComponent(kind)}`, { cache: "no-store" });
    if (!response.ok) return new Set();
    const json: { data: FavoriteIdsResponse } = await response.json();
    return new Set(json.data.itemIds);
  },

  async setFavorite(itemId, isFavorite, kind = "product") {
    await fetch(`/api/favorites/${encodeURIComponent(kind)}/${encodeURIComponent(itemId)}`, {
      method: isFavorite ? "PUT" : "DELETE",
    });
  },
};

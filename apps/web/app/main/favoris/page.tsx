import type { Metadata } from "next";

import { parseFavoritesSort, parseFavoritesTab, parseTerroirRegionFilter } from "@/src/domain/favorites";
import { verifySession } from "@/src/features/auth/server";
import { FavoritesView } from "@/src/features/favorites/FavoritesView";
import { routes } from "@/src/lib/routing/routes";
import { getAccountProfile } from "@/src/services/account-profile.server";

interface PageProps {
  searchParams: Promise<{ onglet?: string; tri?: string; terroir?: string; stock?: string; boutiques?: string; origine?: string; q?: string }>;
}

export const metadata: Metadata = {
  title: "Mes favoris | 42 Markets",
  robots: { index: false, follow: false },
};

/** Protected (rule 7) — the first real use of `verifySession` outside the per-store pages. */
export default async function FavoritesPage({ searchParams }: PageProps) {
  const user = await verifySession(routes.main.favorites);
  const { onglet, tri, terroir, stock, boutiques, origine, q } = await searchParams;

  const profile = await getAccountProfile(user.id);
  const now = new Date();
  // The list is read live from the API on this very request.
  const lastSyncedAtIso = now.toISOString();

  return (
    <FavoritesView
      cityName={profile?.city ?? ""}
      activeTab={parseFavoritesTab(onglet)}
      sort={parseFavoritesSort(tri)}
      terroirRegion={parseTerroirRegionFilter(terroir)}
      inStockOnly={stock === "1"}
      storeSlugs={boutiques ? boutiques.split(",").filter(Boolean) : []}
      origins={origine ? origine.split(",").filter(Boolean) : []}
      query={q ?? ""}
      now={now}
      lastSyncedAtIso={lastSyncedAtIso}
    />
  );
}

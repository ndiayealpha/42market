"use client";

import { useQuery } from "@tanstack/react-query";

import { useSession } from "@/src/features/auth";
import type { MyShop } from "./my-shops.types";

export const MY_SHOPS_QUERY_KEY = ["me", "shops"] as const;

/** The signed-in user's shops — decides whether the "Espace épicier" entry is offered at all. */
export function useMyShops() {
  const session = useSession();
  const isSignedIn = Boolean(session.user);
  const query = useQuery({
    queryKey: MY_SHOPS_QUERY_KEY,
    enabled: isSignedIn,
    queryFn: async (): Promise<MyShop[]> => {
      const response = await fetch("/api/me/shops", { cache: "no-store" });
      if (!response.ok) return [];
      const json: { data: { shops: MyShop[] } } = await response.json();
      return json.data.shops;
    },
    staleTime: 60_000,
  });
  return { shops: query.data ?? [], isLoading: isSignedIn && query.isPending };
}

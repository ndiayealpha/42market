"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, useTransition } from "react";

import { switchActiveShopAction } from "./actions";
import { type MyShop, SHOP_STATUS_LABELS } from "./my-shops.types";

/** Every back-office query is scoped to the active shop — dropped on switch. */
const MERCHANT_QUERY_ROOTS = ["merchant-orders", "merchant-stock", "merchant-profile"] as const;

/**
 * Shop ↔ shop for multi-shop accounts — one session throughout, no
 * re-login. The shop list comes from the user's real memberships; the
 * server action re-checks it before remembering a choice. Used by the
 * shell's user menu (`MerchantUserMenu`).
 */
export function useShopSwitch() {
  const [isPending, startTransition] = useTransition();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  function switchTo(shopId: string) {
    setError(null);
    // Never show the previous shop's orders/stock/profile for a moment.
    for (const key of MERCHANT_QUERY_ROOTS) queryClient.removeQueries({ queryKey: [key] });
    startTransition(async () => {
      const result = await switchActiveShopAction(shopId);
      if (result?.error) setError(result.error);
    });
  }

  return { switchTo, isPending, error };
}

/** Shown on every back-office page while the shop awaits activation — the shop is real and editable, just not public yet. */
export function PendingShopBanner({ shop }: { shop: MyShop }) {
  if (shop.status === "ACTIVE") return null;
  return (
    <div role="status" className="bg-catalog-chip px-4 py-2 text-center text-sm text-foreground-strong">
      <strong>{shop.name}</strong> — {SHOP_STATUS_LABELS[shop.status]}.{" "}
      {shop.status === "PENDING"
        ? "Vous pouvez déjà préparer votre catalogue ; une fois votre dossier validé par notre équipe, vous ouvrirez la boutique depuis le tableau de bord."
        : "La boutique n'est plus visible des clients et ne peut plus être modifiée."}
    </div>
  );
}

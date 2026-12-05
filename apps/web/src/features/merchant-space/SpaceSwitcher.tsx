"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, useTransition } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";
import { switchActiveShopAction } from "./actions";
import { type MyShop, SHOP_ROLE_LABELS, SHOP_STATUS_LABELS } from "./my-shops.types";

/** Every back-office query is scoped to the active shop — dropped on switch. */
const MERCHANT_QUERY_ROOTS = ["merchant-orders", "merchant-stock", "merchant-profile"] as const;

export interface SpaceSwitcherProps {
  shops: MyShop[];
  activeShopId: string;
  /** "bar" = compact mobile strip, "inline" = desktop header slot. */
  variant?: "bar" | "inline";
}

/**
 * Personal ↔ merchant space, and shop ↔ shop for multi-shop accounts — one
 * session throughout, no re-login. The shop list comes from the user's real
 * memberships; the server action re-checks it before remembering a choice.
 */
export function SpaceSwitcher({ shops, activeShopId, variant = "inline" }: SpaceSwitcherProps) {
  const [isPending, startTransition] = useTransition();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const activeShop = shops.find((shop) => shop.id === activeShopId) ?? shops[0];

  function handleChange(shopId: string) {
    setError(null);
    // Never show the previous shop's orders/stock/profile for a moment.
    for (const key of MERCHANT_QUERY_ROOTS) queryClient.removeQueries({ queryKey: [key] });
    startTransition(async () => {
      const result = await switchActiveShopAction(shopId);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className={`flex items-center gap-3 ${variant === "bar" ? "w-full justify-between" : ""}`}>
      {shops.length > 1 ? (
        <label className="flex items-center gap-2 text-sm font-semibold text-foreground-strong">
          <Icon name="store" size={18} decorative />
          <span className="sr-only">Épicerie gérée</span>
          <select
            value={activeShop?.id}
            onChange={(event) => handleChange(event.target.value)}
            disabled={isPending}
            className="max-w-[220px] rounded-lg border border-border bg-surface px-2 py-1 text-sm font-semibold"
          >
            {shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
                {shop.status !== "ACTIVE" ? ` — ${SHOP_STATUS_LABELS[shop.status]}` : ""}
              </option>
            ))}
          </select>
        </label>
      ) : (
        activeShop && (
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground-strong">
            <Icon name="store" size={18} decorative />
            {activeShop.name}
          </span>
        )
      )}
      {activeShop && <span className="hidden text-xs text-muted-foreground lg:inline">{SHOP_ROLE_LABELS[activeShop.role]}</span>}
      <Link
        href={routes.main.home}
        className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm font-semibold text-foreground-strong hover:bg-background"
      >
        <Icon name="user" size={16} decorative />
        Espace personnel
      </Link>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shown on every back-office page while the shop awaits activation — the shop is real and editable, just not public yet. */
export function PendingShopBanner({ shop }: { shop: MyShop }) {
  if (shop.status === "ACTIVE") return null;
  return (
    <div role="status" className="bg-catalog-chip px-4 py-2 text-center text-sm text-foreground-strong">
      <strong>{shop.name}</strong> — {SHOP_STATUS_LABELS[shop.status]}.{" "}
      {shop.status === "PENDING"
        ? "Vous pouvez déjà préparer votre catalogue ; la boutique sera visible des clients après validation par notre équipe."
        : "La boutique n'est plus visible des clients et ne peut plus être modifiée."}
    </div>
  );
}

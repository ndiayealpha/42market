"use client";

import { useMerchantStats } from "@/src/hooks/useMerchantOrders";

/** Orders to prepare or being prepared (shop-wide stats, refreshed with every order change). `override` skips the query — stories only. */
export function usePendingOrdersCount(override?: number): number {
  const { stats } = useMerchantStats({ enabled: override === undefined });
  return override ?? stats?.orderCounts["a-preparer"] ?? 0;
}

/** The bell's live count, positioned over its parent (`relative`) — 16px brick-red dot per the Figma header. */
export function MerchantPendingOrdersBadge({ count }: { count?: number }) {
  const value = usePendingOrdersCount(count);
  if (value <= 0) return null;
  return (
    <span className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-promo-red px-1 text-[10px] font-semibold leading-none text-white">
      {value > 99 ? "99+" : value}
    </span>
  );
}

"use client";

import { Badge } from "@/src/components/atoms/Badge/Badge";
import { useMerchantStats } from "@/src/hooks/useMerchantOrders";

/** The bell's live count: orders to prepare or being prepared (shop-wide stats, refreshed with every order change). */
export function MerchantPendingOrdersBadge({ count }: { count?: number }) {
  const { stats } = useMerchantStats({ enabled: count === undefined });
  const value = count ?? stats?.orderCounts["a-preparer"] ?? 0;
  if (value <= 0) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5">
      <Badge variant="count" color="danger">
        {value}
      </Badge>
    </span>
  );
}

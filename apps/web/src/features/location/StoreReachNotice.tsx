"use client";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatOutOfReach } from "@/src/domain/store-reach";
import { useStoreReach } from "@/src/hooks/useStoreReach";

export interface StoreReachNoticeProps {
  storeSlug: string | null | undefined;
  storeName?: string;
  className?: string;
}

/**
 * "Cette épicerie est à 412 km de Rennes, hors de votre rayon de 20 km." —
 * on a shop's page, a product sheet and the cart, only when that shop lies
 * beyond the header's radius. Renders nothing otherwise.
 */
export function StoreReachNotice({ storeSlug, storeName, className }: StoreReachNoticeProps) {
  const reach = useStoreReach(storeSlug);
  if (!reach) return null;
  return (
    <p role="status" className={`flex items-start gap-2 border border-mk-red/30 bg-mk-red-soft px-3 py-2 text-sm text-mk-red-ink ${className ?? ""}`}>
      <Icon name="location" size={16} className="mt-0.5 shrink-0" decorative />
      <span>
        {formatOutOfReach(reach, storeName)} Le retrait se fait sur place, dans cette épicerie.
      </span>
    </p>
  );
}

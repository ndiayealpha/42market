"use client";

import { useCallback, useState } from "react";

import type { CartLine } from "@/src/domain/cart";
import { formatOutOfReach } from "@/src/domain/store-reach";
import { usePickupTime } from "@/src/hooks/usePickupTime";
import { useStoreDetail } from "@/src/hooks/useStoreDetail";
import { useStoreReach } from "@/src/hooks/useStoreReach";
import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { useCartRepricing } from "@/src/lib/cart/useCartRepricing";

import { CartTemplate } from "./CartTemplate";

interface RemovedLine {
  line: CartLine;
  index: number;
  storeSlug: string;
  storeName: string;
}

/** Thin container: reads the real line-item cart store (plus the pickup shop's published details) and hands it to the pure `CartTemplate` (same split as `ProfileView`/`ProfileTemplate`). */
export function CartView({ checkoutUnavailable = false }: { checkoutUnavailable?: boolean }) {
  const { storeSlug, storeName, lines } = useCartLinesState();
  useCartRepricing();
  const { updateQuantity, removeLine, addLine, replaceLines, clear } = useCartLinesActions();
  const { store } = useStoreDetail(storeSlug ?? "");
  const pickupTime = usePickupTime();
  // The cart's shop may lie far from the header's place (a shared link, a favorite…): say so, and ask before checkout.
  const reach = useStoreReach(storeSlug);
  const [removed, setRemoved] = useState<RemovedLine | null>(null);

  function remove(lineId: string) {
    const index = lines.findIndex((line) => line.id === lineId);
    if (index >= 0 && storeSlug && storeName) setRemoved({ line: lines[index], index, storeSlug, storeName });
    removeLine(lineId);
  }

  function undoRemove() {
    if (!removed) return;
    if (lines.length > 0 && storeSlug === removed.storeSlug) {
      // Back in its place, not at the end of the list.
      const next = [...lines];
      next.splice(Math.min(removed.index, next.length), 0, removed.line);
      replaceLines(next);
    } else {
      addLine(removed.storeSlug, removed.storeName, removed.line);
    }
    setRemoved(null);
  }

  const dismissRemoved = useCallback(() => setRemoved(null), []);

  return (
    <CartTemplate
      storeName={storeName}
      store={storeSlug ? { slug: storeSlug, pickupTime, address: store?.address, acceptsOrders: store?.acceptsOrders } : null}
      lines={lines}
      onUpdateQuantity={updateQuantity}
      onRemoveLine={remove}
      onClear={() => {
        setRemoved(null);
        clear();
      }}
      removedLine={removed?.line ?? null}
      onUndoRemove={undoRemove}
      onDismissRemoved={dismissRemoved}
      checkoutUnavailable={checkoutUnavailable}
      outOfReachWarning={reach ? formatOutOfReach(reach, storeName ?? undefined) : null}
    />
  );
}

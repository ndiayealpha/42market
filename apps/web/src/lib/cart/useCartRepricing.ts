"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { repriceLines } from "@/src/domain/cart";
import { useToast } from "@/src/providers/toast-provider";
import { productsApi } from "@/src/services/shops.api";

import { getCartLinesSnapshot, useCartLinesActions, useCartLinesState } from "./cart-lines.store";

/**
 * Brings the cart up to date with the catalog when the cart or checkout
 * screen opens (and whenever the set of products changes): current prices,
 * and quantities capped at what the shop still has — apps/api always charges
 * the current price and refuses more than the stock. Says so when something
 * moved. Best-effort: if the catalog can't be reached, the cart is left as is.
 * `refresh()` checks again on demand (e.g. after the order was refused for stock).
 */
export function useCartRepricing(): { refresh: () => void } {
  const { lines } = useCartLinesState();
  const { replaceLines } = useCartLinesActions();
  const toast = useToast();
  const productIds = [...new Set(lines.map((line) => line.productId))].sort().join(",");
  const checkedIds = useRef<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  const refresh = useCallback(() => {
    checkedIds.current = null;
    setRefreshCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!productIds || checkedIds.current === productIds) return;
    checkedIds.current = productIds;
    let isCancelled = false;

    productsApi
      .search({ ids: productIds, limit: 100 })
      .then((products) => {
        if (isCancelled) return;
        // Read the latest lines: quantities may have changed while the request was in flight.
        const snapshot = getCartLinesSnapshot();
        const result = repriceLines(snapshot, products);
        // Stored whenever anything moved, the shop's latest stock included (the cart's stepper ceiling).
        if (JSON.stringify(result.lines) !== JSON.stringify(snapshot)) replaceLines(result.lines);
        const gone = [...result.removedNames, ...result.soldOutNames];
        if (gone.length > 0) {
          toast.show(`Retiré de votre cabas (plus disponible) : ${gone.join(", ")}.`, "error");
        }
        if (result.cappedLabels.length > 0) {
          toast.show(`Quantité ajustée au stock de l'épicerie : ${result.cappedLabels.join(", ")}.`, "info");
        }
        if (result.repricedNames.length > 0) {
          toast.show(`Prix mis à jour : ${result.repricedNames.join(", ")}.`, "info");
        }
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [productIds, refreshCount, replaceLines, toast]);

  return { refresh };
}

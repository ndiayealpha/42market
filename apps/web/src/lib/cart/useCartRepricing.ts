"use client";

import { useEffect, useRef } from "react";

import { repriceLines } from "@/src/domain/cart";
import { useToast } from "@/src/providers/toast-provider";
import { productsApi } from "@/src/services/shops.api";

import { getCartLinesSnapshot, useCartLinesActions, useCartLinesState } from "./cart-lines.store";

/**
 * Brings the cart's prices up to date with the catalog when the cart or
 * checkout screen opens (and whenever the set of products changes), and
 * says so when something moved — apps/api always charges the current price.
 * Best-effort: if the catalog can't be reached, the cart is left as is.
 */
export function useCartRepricing(): void {
  const { lines } = useCartLinesState();
  const { replaceLines } = useCartLinesActions();
  const toast = useToast();
  const productIds = [...new Set(lines.map((line) => line.productId))].sort().join(",");
  const checkedIds = useRef<string | null>(null);

  useEffect(() => {
    if (!productIds || checkedIds.current === productIds) return;
    checkedIds.current = productIds;
    let isCancelled = false;

    productsApi
      .search({ ids: productIds, limit: 100 })
      .then((products) => {
        if (isCancelled) return;
        // Read the latest lines: quantities may have changed while the request was in flight.
        const result = repriceLines(getCartLinesSnapshot(), products);
        if (result.repricedNames.length === 0 && result.removedNames.length === 0) return;
        replaceLines(result.lines);
        if (result.removedNames.length > 0) {
          toast.show(`Retiré de votre cabas (plus disponible) : ${result.removedNames.join(", ")}.`, "error");
        }
        if (result.repricedNames.length > 0) {
          toast.show(`Prix mis à jour : ${result.repricedNames.join(", ")}.`, "info");
        }
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [productIds, replaceLines, toast]);
}

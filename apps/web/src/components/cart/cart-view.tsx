"use client";

import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { useCartRepricing } from "@/src/lib/cart/useCartRepricing";

import { CartTemplate } from "./CartTemplate";

/** Thin container: reads the real line-item cart store and hands it to the pure `CartTemplate` (same split as `ProfileView`/`ProfileTemplate`). */
export function CartView({ checkoutUnavailable = false }: { checkoutUnavailable?: boolean }) {
  const { storeName, lines } = useCartLinesState();
  useCartRepricing();
  const { updateQuantity, removeLine } = useCartLinesActions();

  return <CartTemplate storeName={storeName} lines={lines} onUpdateQuantity={updateQuantity} onRemoveLine={removeLine} checkoutUnavailable={checkoutUnavailable} />;
}

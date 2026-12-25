"use client";

import { useState, type ReactNode } from "react";

import { StoreSwitchConfirmDialog } from "@/src/components/molecules/StoreSwitchConfirmDialog/StoreSwitchConfirmDialog";
import { maxLineQuantity } from "@/src/domain/cart";
import type { Media } from "@/src/domain/store-merchandising";
import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { useToast } from "@/src/providers/toast-provider";

export interface CartProductInput {
  id: string;
  name: string;
  packagingLabel: string;
  price: number;
  image: Media;
  storeSlug: string;
  storeName: string;
  quantity?: number;
  /** Units the shop has, when the caller knows it — the cabas never goes above it. */
  stockQuantity?: number;
}

/**
 * The hook every `ProductCard` "+" button uses to add a REAL line to the
 * cabas (`cart-lines.store.ts`), not just bump the shared counter.
 *
 * Before this, every catalog/promo/deal/favorite/related/search card's "+"
 * only called `useAddToCart`'s bare `increment()` (Phase 0 audit — "no
 * add-to-cart flow exists yet"): the Header badge went up, but the real
 * cart (`/main/panier`, Checkout) never actually received the product —
 * a user-visible bug (badge shows "2", cart page shows empty). `useAddToCart`
 * itself is kept as-is for the 2 call sites that only ever had an
 * aggregate label and no real product to attach (`RecipeKitCard`,
 * `NotificationCard`) — see their own code for that known, separate gap.
 *
 * Enforces the same mono-store rule as `ProductPurchaseBox`/`StoreContextBar`/
 * `BulkAddBar`, via the shared `StoreSwitchConfirmDialog`: adding from a
 * different store than the one already in the cabas asks for confirmation
 * before clearing it. Callers must render the returned `dialog` somewhere
 * in their tree (same pattern as any other co-located confirm dialog).
 */
export function useAddProductToCart(): {
  addToCart: (item: CartProductInput) => void;
  /** Several products of ONE shop at once (a recipe's ingredients): one confirmation if the cabas holds another shop, one summary toast. */
  addManyToCart: (items: CartProductInput[]) => void;
  dialog: ReactNode;
} {
  const cart = useCartLinesState();
  const { addLine, clear } = useCartLinesActions();
  const toast = useToast();
  const [pendingItems, setPendingItems] = useState<CartProductInput[] | null>(null);

  /** True when the line grew; `quiet` leaves the success toast to the caller (batch adds). */
  function commitAdd(item: CartProductInput, quiet = false): boolean {
    const inCart = cart.storeSlug === item.storeSlug ? (cart.lines.find((line) => line.productId === item.id) ?? null) : null;
    const known = item.stockQuantity ?? inCart?.stockQuantity;
    if (known !== undefined && (inCart?.quantity ?? 0) >= maxLineQuantity({ stockQuantity: known })) {
      toast.show(known > 0 ? `Plus que ${known} « ${item.name} » en stock : déjà tout dans votre cabas.` : `« ${item.name} » n'est plus en stock.`, "error");
      return false;
    }
    addLine(item.storeSlug, item.storeName, {
      id: item.id,
      productId: item.id,
      name: item.name,
      packagingLabel: item.packagingLabel,
      unitPrice: item.price,
      image: item.image,
      quantity: item.quantity,
      stockQuantity: item.stockQuantity,
    });
    if (!quiet) toast.show(`${item.name} ajouté au cabas.`, "success");
    return true;
  }

  function commitAll(items: CartProductInput[]) {
    if (items.length === 1) {
      commitAdd(items[0]);
      return;
    }
    const added = items.filter((item) => commitAdd(item, true)).length;
    if (added > 0) toast.show(`${added} produit${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""} au cabas.`, "success");
  }

  function addManyToCart(items: CartProductInput[]) {
    if (items.length === 0) return;
    if (cart.storeSlug && cart.storeSlug !== items[0].storeSlug) {
      setPendingItems(items);
      return;
    }
    commitAll(items);
  }

  function handleConfirmSwitch() {
    if (!pendingItems) return;
    clear();
    commitAll(pendingItems);
    setPendingItems(null);
  }

  const dialog = (
    <StoreSwitchConfirmDialog open={pendingItems != null} onClose={() => setPendingItems(null)} onConfirm={handleConfirmSwitch}>
      Votre cabas contient des articles de {cart.storeName}. Changer d&apos;épicerie videra votre cabas actuel.
    </StoreSwitchConfirmDialog>
  );

  return { addToCart: (item) => addManyToCart([item]), addManyToCart, dialog };
}

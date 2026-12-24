"use client";

import type { CartResponse, ReplaceCartRequest } from "@42markets/contracts";
import { useEffect, useRef, useState } from "react";

import { StoreSwitchConfirmDialog } from "@/src/components/molecules/StoreSwitchConfirmDialog/StoreSwitchConfirmDialog";
import { planCartHydration, type CartSnapshot } from "@/src/domain/cart";
import { useSession } from "@/src/features/auth";

import { getCartSnapshot, useCartLinesActions, useCartLinesState } from "./cart-lines.store";
import { getCartOwner, setCartOwner } from "./cart-owner";

const SYNC_DEBOUNCE_MS = 800;
const HYDRATE_RETRY_DELAY_MS = 1200;

interface CartEnvelope {
  data?: CartResponse;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One retry after a short delay — the very first authenticated request
 * right after sign-in can race another concurrent one (cart, favorites,
 * notification counts all loading at once) to mint this server's cached
 * access token; only one wins, the other gets a transient 401 (see
 * `src/lib/backend/authenticated-fetch.ts`'s own comment on this). A plain
 * `fetch` has no built-in retry the way TanStack Query's `useQuery` does,
 * so hydration gets one here explicitly.
 */
async function fetchCartWithRetry(): Promise<CartEnvelope | null> {
  const first = await fetch("/api/cart", { cache: "no-store" }).catch(() => null);
  if (first?.ok) return first.json();

  await delay(HYDRATE_RETRY_DELAY_MS);
  const retry = await fetch("/api/cart", { cache: "no-store" }).catch(() => null);
  return retry?.ok ? retry.json() : null;
}

/**
 * Invisible — mounted once in `app/main/layout.tsx`. Keeps the tab's cart
 * (sessionStorage) and the account's saved cart in step:
 *
 * 1. On every page load while signed in, meets the saved cart
 *    (`planCartHydration`): a tab already synced for this account keeps its
 *    own cart (a reload never adds the two up); a cart filled while signed
 *    out is combined once with the saved one (`mergeCarts`) — one empty →
 *    the other; same shop → merged; two shops → the customer chooses (a
 *    cart holds one shop). Nothing is written to the server before that, so
 *    a cart filled while signed out never silently replaces the account's.
 * 2. Debounced background sync: every local cart change is PUT to the
 *    server after `SYNC_DEBOUNCE_MS` of quiet, so a burst of quantity
 *    clicks writes once, not once per click.
 * 3. On sign-out (or an expired session), empties the tab's cart: it
 *    belongs to that account (saved on the server) and must not follow the
 *    next person on a shared device.
 */
export function CartSync() {
  const { isAuthenticated, user } = useSession();
  const userId = user?.id ?? null;
  const state = useCartLinesState();
  const { hydrate, clear } = useCartLinesActions();
  const hasHydratedRef = useRef(false);
  const wasAuthenticatedRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // False until the sign-in merge is settled: the server's cart is never overwritten before.
  const [canSync, setCanSync] = useState(false);
  const [conflict, setConflict] = useState<CartSnapshot | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      wasAuthenticatedRef.current = true;
      return;
    }
    if (!wasAuthenticatedRef.current) return;
    // Signed out (or the session expired) after being signed in.
    wasAuthenticatedRef.current = false;
    hasHydratedRef.current = false;
    setCanSync(false);
    setConflict(null);
    setCartOwner(null);
    clear();
  }, [isAuthenticated, clear]);

  useEffect(() => {
    if (!isAuthenticated || !userId || hasHydratedRef.current) return;
    hasHydratedRef.current = true;

    // From here on the tab's cart is this account's: a reload must not merge it again.
    const settle = () => {
      setCartOwner(userId);
      setCanSync(true);
    };

    fetchCartWithRetry()
      .then((json) => {
        const server = json?.data;
        if (!server) {
          // Unknown saved cart: keep the tab's without claiming it, so the next load tries the merge again.
          setCanSync(getCartOwner() === userId);
          return;
        }
        const plan = planCartHydration(getCartSnapshot(), server, { ownerId: getCartOwner(), userId });
        if (plan.kind === "use-server") hydrate(server.storeSlug, server.storeName, server.lines);
        if (plan.kind === "merged") hydrate(plan.cart.storeSlug, plan.cart.storeName, plan.cart.lines);
        if (plan.kind === "conflict") {
          setConflict(server);
          return;
        }
        settle();
      })
      .catch(() => {
        // Best-effort — the local, session-only cart still works on its own; nothing is pushed until a load succeeds.
      });
  }, [isAuthenticated, userId, hydrate]);

  useEffect(() => {
    if (!isAuthenticated || !canSync) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state satisfies ReplaceCartRequest),
      }).catch(() => {
        // Best-effort — a failed background sync doesn't surface to the user;
        // the next local change (or the next hydration) will retry it.
      });
    }, SYNC_DEBOUNCE_MS);

    return () => clearTimeout(debounceRef.current);
  }, [isAuthenticated, canSync, state]);

  function keepCurrentCart() {
    setConflict(null);
    if (userId) setCartOwner(userId);
    setCanSync(true);
  }

  function keepSavedCart() {
    if (conflict) hydrate(conflict.storeSlug, conflict.storeName, conflict.lines);
    setConflict(null);
    if (userId) setCartOwner(userId);
    setCanSync(true);
  }

  // Dismissed (Escape, outside click): nothing is chosen nor overwritten — both carts stay as they are
  // (the tab's one unsynced) and the question comes back on the next page load.
  function postponeChoice() {
    setConflict(null);
  }

  return (
    <StoreSwitchConfirmDialog
      open={conflict !== null}
      title="Deux cabas différents"
      onClose={postponeChoice}
      onCancel={keepSavedCart}
      cancelLabel={`Reprendre ${conflict?.storeName ?? "le cabas enregistré"}`}
      onConfirm={keepCurrentCart}
      confirmLabel={`Garder ${state.storeName ?? "ce cabas"}`}
    >
      Vous aviez un cabas enregistré chez {conflict?.storeName ?? "une autre épicerie"}. Un cabas ne contient qu&apos;une épicerie : choisissez celui à garder,
      l&apos;autre sera remplacé.
    </StoreSwitchConfirmDialog>
  );
}

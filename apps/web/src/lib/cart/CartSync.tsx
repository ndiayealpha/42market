"use client";

import type { CartResponse, ReplaceCartRequest } from "@42markets/contracts";
import { useEffect, useRef } from "react";

import { useSession } from "@/src/features/auth";

import { useCartLinesActions, useCartLinesState } from "./cart-lines.store";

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
 * Invisible — mounted once in `app/main/layout.tsx` (already a protected
 * area). Does two things, neither of which touches any of the ~6 existing
 * `addLine`/`updateQuantity`/`removeLine` call sites scattered across
 * product/recipe cards:
 *
 * 1. On sign-in, hydrates the local (sessionStorage) cart from the
 *    server's persisted one — but only if the local cart is empty, so an
 *    in-progress local cart in this tab is never silently overwritten.
 * 2. Debounced background sync: every local cart change is PUT to the
 *    server after `SYNC_DEBOUNCE_MS` of quiet, so a burst of quantity
 *    clicks writes once, not once per click (no sauvegarde inutile).
 *
 * Both are no-ops while signed out — the cart stays exactly the
 * session-only experience it always was for an anonymous visitor.
 */
export function CartSync() {
  const { isAuthenticated } = useSession();
  const state = useCartLinesState();
  const { hydrate } = useCartLinesActions();
  const hasHydratedRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!isAuthenticated || hasHydratedRef.current) return;
    hasHydratedRef.current = true;

    fetchCartWithRetry()
      .then((json) => {
        const server = json?.data;
        if (server && server.lines.length > 0 && state.lines.length === 0) {
          hydrate(server.storeSlug, server.storeName, server.lines);
        }
      })
      .catch(() => {
        // Best-effort — the local, session-only cart still works on its own.
      });
    // Intentionally only on sign-in, not on every local cart change — see `hasHydratedRef`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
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
  }, [isAuthenticated, state]);

  return null;
}

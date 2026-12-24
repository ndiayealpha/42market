"use client";

import type { PlatformRules } from "@42markets/contracts";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { buildOrderTotals } from "@/src/domain/cart";
import { formatPickupSlotLabel, getCheckoutStepStates, type CheckoutStepId, type PaymentMethodId, type PickupSlot } from "@/src/domain/checkout";
import type { StoreDetail, StoreDetailWithContact } from "@/src/domain/store-detail";
import { usePlaceOrder } from "@/src/hooks/usePlaceOrder";
import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { useCartRepricing } from "@/src/lib/cart/useCartRepricing";
import { VAT_RATE_PERCENT } from "@/src/lib/constants";
import { routes } from "@/src/lib/routing/routes";

import { CheckoutTemplate } from "./CheckoutTemplate";
import { buildPickupDays } from "./pickup-schedule";
import { buildSlotsByDay } from "./slot-params";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface CheckoutViewProps {
  /** Computed once, server-side, and passed down — never `Date.now()`/`new Date()` inside this client tree's render body. */
  now: Date;
  store: StoreDetailWithContact;
  /** The customer's "e-mail when my order is ready" preference — the e-mail tile only shows when it is on. */
  emailOnOrderReady: boolean;
  /** Read server-side from `GET /payments/config`. */
  cardPaymentEnabled: boolean;
}

function findSlotById(store: StoreDetail, now: Date, slotId: string | undefined, rules: PlatformRules): { slot: PickupSlot; dateIso: string } | undefined {
  if (!slotId) return undefined;
  for (const [dateIso, slots] of buildSlotsByDay(store, now, rules)) {
    const match = slots.find((slot) => slot.id === slotId);
    if (match) return { slot: match, dateIso };
  }
  return undefined;
}

/** Omit the pickup-rules pastille only when literally no slot (window or express) is bookable today — the simplest heuristic that still never overpromises. */
function hasExpressPromiseToday(store: StoreDetail, now: Date, rules: PlatformRules): boolean {
  const today = buildPickupDays(now, store.openingHours).find((day) => day.isToday);
  if (!today) return false;
  const slotsByDay = buildSlotsByDay(store, now, rules);
  const todaySlots = slotsByDay.get(today.dateIso) ?? [];
  return todaySlots.some((slot) => slot.status !== "unavailable");
}

/**
 * Client container: wires the real cart store, the slot/payment selection
 * state, `getCheckoutStepStates`'s "last interacted step", and
 * `usePlaceOrder` — then hands everything to the pure `CheckoutTemplate`.
 *
 * The brief asks for a server-side redirect to `/main/panier` when the
 * cart is empty on load. `cart-lines.store.ts` is an in-memory, client-only
 * zustand store with no persistence (no cookie, no localStorage) — the
 * Server Component page genuinely cannot see its contents, so a true
 * server-side check isn't possible without changing that store (out of
 * bounds, see the brief's "do not modify" list). This redirects client-side
 * on mount instead, which is the closest honest equivalent; the "empty
 * cart" toast mentioned as a nice-to-have is skipped for the same reason
 * `router.replace` already fires before the page would meaningfully paint.
 */
export function CheckoutView({ now, store, emailOnOrderReady, cardPaymentEnabled }: CheckoutViewProps) {
  const rules = usePlatformRules();
  const router = useRouter();
  const { storeSlug, storeName, lines } = useCartLinesState();
  const { refresh: recheckCart } = useCartRepricing();
  const { clear } = useCartLinesActions();
  // A double click must place one order: this ref blocks a second call before
  // React re-renders with `isPending`, and the attempt's key makes apps/api
  // return the same order if a request is replayed anyway (network retry).
  const isSubmittingRef = useRef(false);
  // The key belongs to one exact order (shop, lines, slot, payment method):
  // any change, or a refusal by apps/api (no order was created), starts a
  // new attempt — otherwise a retry after a failed card payment replayed the
  // cancelled card order instead of placing the on-site one.
  const attemptRef = useRef<{ key: string; signature: string } | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("onsite");
  const [lastInteractedStep, setLastInteractedStep] = useState<CheckoutStepId>("slot");
  const placeOrder = usePlaceOrder();

  // Guarded by `!placeOrder.isSuccess`: a successful order clears the cart
  // on its way to `/main/commandes/cmd-4289`, which would otherwise make
  // `lines.length === 0` true for a render or two and send the user back
  // to `/main/panier` instead, racing (and winning over) the intended
  // redirect — caught via the manual browser smoke test.
  useEffect(() => {
    if (lines.length === 0 && !placeOrder.isSuccess) {
      router.replace(routes.main.cart);
    }
  }, [lines.length, placeOrder.isSuccess, router]);

  const handleSelectSlot = useCallback((slotId: string | undefined) => {
    setSelectedSlotId(slotId);
    setLastInteractedStep("slot");
  }, []);

  const handleChangePaymentMethod = useCallback((id: PaymentMethodId) => {
    setPaymentMethod(id);
    setLastInteractedStep("payment");
  }, []);

  if (lines.length === 0) {
    return null;
  }

  const selectedMatch = findSlotById(store, now, selectedSlotId, rules);
  const selectedSlot = selectedMatch?.slot;
  const selectedDayLabel = selectedMatch ? buildPickupDays(now, store.openingHours).find((day) => day.dateIso === selectedMatch.dateIso)?.label : undefined;
  const selectedSlotTime = selectedSlot ? (selectedSlot.kind === "window" ? formatPickupSlotLabel(selectedSlot) : "Retrait express") : undefined;
  // Stepper's "Moment choisi": "Jeu. 24 • 9h00 - 10h00", as in the Figma.
  const selectedSlotLabel = selectedSlotTime && selectedDayLabel ? `${selectedDayLabel} • ${selectedSlotTime}` : selectedSlotTime;

  const stepStates = getCheckoutStepStates(lastInteractedStep, Boolean(storeSlug));
  const totals = buildOrderTotals(lines, { vatRatePercent: VAT_RATE_PERCENT, isPaid: false });
  const totalLine = totals.find((line) => line.kind === "total");
  const totalAmount = totalLine?.kind === "total" ? totalLine.amount : 0;
  const errorResult = placeOrder.data && !placeOrder.data.ok ? placeOrder.data : undefined;
  // Paused by the shop: say so before the customer tries (apps/api refuses anyway).
  const pausedError = store.acceptsOrders === false ? { kind: "rejected" as const, message: `${store.name} ne prend pas de nouvelles commandes pour le moment. Réessayez plus tard.` } : undefined;

  function handleConfirm() {
    if (!selectedSlot || !storeSlug || !storeName || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    const method = cardPaymentEnabled ? paymentMethod : "onsite";
    const signature = attemptSignature(storeSlug, lines, selectedSlot.id, method);
    if (attemptRef.current?.signature !== signature) attemptRef.current = { key: newAttemptKey(), signature };
    placeOrder.mutate(
      { storeSlug, storeName, lines, slot: selectedSlot, paymentMethod: method, idempotencyKey: attemptRef.current.key },
      {
        onSettled: () => {
          isSubmittingRef.current = false;
        },
        onSuccess: (result) => {
          if (!result.ok) {
            // Refused by apps/api (stock, slot, shop paused, card payment unavailable…): no order exists, so the next
            // try is a new attempt. The cart is checked again against the catalog — quantities above the stock are lowered and said so.
            // A network failure (`onError`) keeps the key instead: the order may exist, and a retry must get it back.
            attemptRef.current = null;
            recheckCart();
            return;
          }
          clear();
          // Card: the order waits for the Stripe page (the cart is already spent server-side).
          if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
          else router.push(routes.main.orderDetail(result.orderId));
        },
      },
    );
  }

  return (
    <CheckoutTemplate
      now={now}
      store={store}
      cartLines={lines}
      emailOnOrderReady={emailOnOrderReady}
      stepStates={stepStates}
      selectedSlotId={selectedSlotId}
      selectedSlotLabel={selectedSlotLabel}
      onSelectSlot={handleSelectSlot}
      paymentMethod={paymentMethod}
      cardPaymentEnabled={cardPaymentEnabled}
      onChangePaymentMethod={handleChangePaymentMethod}
      hasExpressPromiseToday={hasExpressPromiseToday(store, now, rules)}
      confirmOrder={{
        totalAmount,
        disabled: !selectedSlot || pausedError !== undefined,
        isPending: placeOrder.isPending,
        error: pausedError ?? errorResult?.error,
        onConfirm: handleConfirm,
      }}
    />
  );
}

/** What makes two confirmations "the same order" — a different one gets a new key. */
function attemptSignature(storeSlug: string, lines: ReadonlyArray<{ productId: string; quantity: number }>, slotId: string, method: PaymentMethodId): string {
  return JSON.stringify([storeSlug, slotId, method, lines.map((line) => [line.productId, line.quantity])]);
}

/** One key per checkout attempt, kept across retries of the same order (see `idempotencyKey`). */
function newAttemptKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

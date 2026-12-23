"use client";

import type { PlatformRules } from "@42markets/contracts";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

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
  isPhoneVerified: boolean;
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
export function CheckoutView({ now, store, isPhoneVerified, cardPaymentEnabled }: CheckoutViewProps) {
  const rules = usePlatformRules();
  const router = useRouter();
  const { storeSlug, storeName, lines } = useCartLinesState();
  useCartRepricing();
  const { clear } = useCartLinesActions();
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
    if (!selectedSlot || !storeSlug || !storeName) return;
    placeOrder.mutate(
      { storeSlug, storeName, lines, slot: selectedSlot, paymentMethod: cardPaymentEnabled ? paymentMethod : "onsite" },
      {
        onSuccess: (result) => {
          if (!result.ok) return;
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
      isPhoneVerified={isPhoneVerified}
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

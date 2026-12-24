import type { CartLine } from "@/src/domain/cart";
import type { CheckoutStepId, CheckoutStepState, PaymentMethodId, PlaceOrderError } from "@/src/domain/checkout";
import type { StoreDetailWithContact } from "@/src/domain/store-detail";
import { StoreReachNotice } from "@/src/features/location/StoreReachNotice";

import { CheckoutHeader } from "./CheckoutHeader";
import { CheckoutHelpCard } from "./CheckoutHelpCard";
import { CheckoutReassuranceRow } from "./CheckoutReassuranceRow";
import { CheckoutStepper } from "./CheckoutStepper";
import { CheckoutStoreSection } from "./CheckoutStoreSection";
import { ConfirmOrderButton } from "./ConfirmOrderButton";
import { OrderRecapSection } from "./OrderRecapSection";
import { PaymentMethodSelector } from "./PaymentMethodSelector";
import { PickupSlotPicker } from "./PickupSlotPicker";

export interface ConfirmOrderSlice {
  totalAmount: number;
  disabled: boolean;
  isPending: boolean;
  error?: PlaceOrderError;
  onConfirm: () => void;
}

export interface CheckoutTemplateProps {
  now: Date;
  store: StoreDetailWithContact;
  cartLines: CartLine[];
  emailOnOrderReady: boolean;
  stepStates: Record<CheckoutStepId, CheckoutStepState>;
  selectedSlotId: string | undefined;
  selectedSlotLabel: string | undefined;
  onSelectSlot: (slotId: string | undefined) => void;
  paymentMethod: PaymentMethodId;
  /** From `GET /payments/config`: false (this shop has no active Stripe account) → the card option is greyed out ("Pas encore proposé par cette épicerie"). */
  cardPaymentEnabled?: boolean;
  onChangePaymentMethod: (id: PaymentMethodId) => void;
  hasExpressPromiseToday: boolean;
  confirmOrder: ConfirmOrderSlice;
}

/**
 * Pure composition of K1→K10 — no hooks, no state, everything comes from
 * props (`CheckoutView` owns all the stateful wiring). Layout (Figma
 * "Parcours retrait 1", square): K2 full width, then a fluid left column
 * (K3, K4, K5) + a 455px right column (K6 with K7/K8 nested, help card)
 * on `lg` that collapses to one stacked column — because the right
 * column's children come after the left column's in the DOM, the mobile
 * stack naturally reads K3, K4, K5, K6, K7, K8, K9 in order.
 */
export function CheckoutTemplate({
  now,
  store,
  cartLines,
  emailOnOrderReady,
  stepStates,
  selectedSlotId,
  selectedSlotLabel,
  onSelectSlot,
  paymentMethod,
  cardPaymentEnabled = false,
  onChangePaymentMethod,
  hasExpressPromiseToday,
  confirmOrder,
}: CheckoutTemplateProps) {
  return (
    <div className="mk-square mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pt-3 pb-10 sm:gap-5">
      <CheckoutHeader hasExpressPromise={hasExpressPromiseToday} />
      {/* The cart asked to confirm a shop beyond the header's radius; reached directly, the warning still shows here. */}
      <StoreReachNotice storeSlug={store.id} storeName={store.name} />
      <CheckoutStepper storeName={store.name} selectedSlotLabel={selectedSlotLabel} stepStates={stepStates} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_455px]">
        <div className="flex min-w-0 flex-col gap-5">
          <CheckoutStoreSection store={store} now={now} />
          <PickupSlotPicker now={now} store={store} selectedSlotId={selectedSlotId} onSelectSlot={onSelectSlot} />
          <CheckoutReassuranceRow emailOnOrderReady={emailOnOrderReady} paymentMethod={paymentMethod} />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <OrderRecapSection lines={cartLines}>
            <PaymentMethodSelector storeName={store.name} cardPaymentEnabled={cardPaymentEnabled} value={paymentMethod} onChange={onChangePaymentMethod} />
            <ConfirmOrderButton {...confirmOrder} />
          </OrderRecapSection>
          <CheckoutHelpCard />
        </div>
      </div>
    </div>
  );
}

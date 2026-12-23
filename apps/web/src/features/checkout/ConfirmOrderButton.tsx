"use client";

import { useEffect, useRef } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatPlaceOrderError, type PlaceOrderError } from "@/src/domain/checkout";
import { formatPrice } from "@/src/lib/format";

export interface ConfirmOrderButtonProps {
  totalAmount: number;
  /** True when store/slot/payment aren't all resolved — in practice this mostly gates on "a slot is selected" (store always resolves once the cart has one, payment always has a default). */
  disabled: boolean;
  isPending: boolean;
  error?: PlaceOrderError;
  onConfirm: () => void;
}

const HELP_TEXT_ID = "confirm-order-help";

/** K8 — the mutation itself (`usePlaceOrder`) is wired in `CheckoutView`, not here; this is a controlled leaf so its disabled/pending/error states are directly testable in Storybook without mocking a network call. */
export function ConfirmOrderButton({ totalAmount, disabled, isPending, error, onConfirm }: ConfirmOrderButtonProps) {
  const alertRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) alertRef.current?.focus();
  }, [error]);

  const isDisabled = disabled || isPending;

  return (
    <div>
      {error && (
        <p
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="mb-3 border border-mk-red/30 bg-mk-red-soft p-3 text-sm font-semibold text-mk-red focus:outline-none"
        >
          {formatPlaceOrderError(error)}
        </p>
      )}
      <button
        type="button"
        disabled={isDisabled}
        aria-describedby={disabled && !isPending ? HELP_TEXT_ID : undefined}
        onClick={onConfirm}
        className="flex h-12 w-full items-center justify-center gap-3 bg-mk-cocoa px-4 text-[15px] font-bold text-white transition-colors hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown disabled:cursor-not-allowed disabled:opacity-50 sm:h-[52px] sm:text-base"
      >
        {isPending ? (
          "Confirmation en cours…"
        ) : (
          <>
            <span>Confirmer la commande · {formatPrice(totalAmount)}</span>
            <Icon name="arrow-right" size={18} decorative />
          </>
        )}
      </button>
      {disabled && (
        <p id={HELP_TEXT_ID} className="sr-only">
          Choisissez un créneau de retrait pour confirmer votre commande.
        </p>
      )}
    </div>
  );
}

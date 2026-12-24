import type { PlaceOrderRequest, PlaceOrderResponse } from "@42markets/contracts";

import type { CartLine } from "@/src/domain/cart";
import type {
  PaymentMethodId,
  PickupSlot,
  PlaceOrderError,
  PlaceOrderResult,
} from "@/src/domain/checkout";

export interface PlaceOrderInput {
  storeSlug: string;
  storeName: string;
  lines: CartLine[];
  slot: PickupSlot;
  paymentMethod: PaymentMethodId;
  /** Same key on a replay → apps/api returns the order already placed instead of a second one. */
  idempotencyKey?: string;
}

export interface CheckoutRepository {
  placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult>;
}

/**
 * apps/api's messages are written for the customer ("Ce créneau est en
 * dehors des horaires…", "Stock insuffisant pour « Mangue »") — shown as is.
 * Card payment happens after this call, on the Stripe page (`checkoutUrl`).
 */
function toError(
  code: string | undefined,
  message: string | undefined,
): PlaceOrderError {
  if (code === "EMPTY_CART") return { kind: "empty-cart" };
  if (message) return { kind: "rejected", message };
  if (code === "SLOT_UNAVAILABLE") return { kind: "slot-unavailable" };
  return { kind: "unknown" };
}

/**
 * Real implementation — `POST /api/orders` (a thin Next.js route proxying
 * apps/api, see `src/lib/backend/authenticated-fetch.ts`), which creates a
 * real `Order` row owned by the authenticated user and clears their
 * persisted cart server-side.
 */
export const checkoutRepository: CheckoutRepository = {
  async placeOrder({
    storeSlug,
    storeName,
    lines,
    slot,
    paymentMethod,
    idempotencyKey,
  }): Promise<PlaceOrderResult> {
    let response: Response;
    try {
      response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug,
          storeName,
          lines,
          slot:
            slot.kind === "window"
              ? { kind: "window", startIso: slot.startIso, endIso: slot.endIso }
              : { kind: "express" },
          paymentMethod,
          idempotencyKey,
        } satisfies PlaceOrderRequest),
      });
    } catch {
      return { ok: false, error: { kind: "unknown" } };
    }

    const json: { data?: Partial<PlaceOrderResponse>; code?: string; message?: string } =
      await response.json().catch(() => ({}));

    if (!response.ok) {
      return { ok: false, error: toError(json.code, json.message) };
    }
    if (!json.data?.id) {
      return { ok: false, error: { kind: "unknown" } };
    }
    return { ok: true, orderId: json.data.id, checkoutUrl: json.data.checkoutUrl ?? null };
  },
};

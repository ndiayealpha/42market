import type { OrderDto } from "@42markets/contracts";
import type { FullOrder } from "@/src/domain/orders";
import { toFullOrder } from "@/src/services/order-mapping";

export interface OrderTrackingRepository {
  getOrderById(id: string): Promise<FullOrder | null>;
  /** Resolves with the cancelled order; throws the API's French message (e.g. the shop already started). */
  cancelOrder(id: string): Promise<FullOrder>;
  /** The still-open Stripe page of a card order awaiting payment; throws the API's French message once it closed. */
  resumePayment(id: string): Promise<string>;
}

/**
 * Real implementation, client-side only (used by `useOrderTracking`'s
 * browser polling) — `GET /api/orders/[id]`, a thin Next.js route proxying
 * apps/api. The initial server-side fetch in
 * `app/main/commandes/[id]/page.tsx` calls the backend directly instead
 * (see that file) rather than this relative `fetch`, which only resolves
 * in a browser. A 404 (wrong owner or unknown id) becomes `null` here,
 * same contract as before.
 */
export const orderTrackingRepository: OrderTrackingRepository = {
  async getOrderById(id) {
    const response = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok) return null;
    const json: { data: OrderDto } = await response.json();
    return toFullOrder(json.data);
  },

  async cancelOrder(id) {
    const response = await fetch(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: "POST" });
    const json: { data?: OrderDto; message?: string } = await response.json().catch(() => ({}));
    if (!response.ok || !json.data) throw new Error(json.message ?? "L'annulation n'a pas abouti. Réessayez dans un instant.");
    return toFullOrder(json.data);
  },

  async resumePayment(id) {
    const response = await fetch(`/api/orders/${encodeURIComponent(id)}/payment/resume`, { method: "POST" });
    const json: { data?: { checkoutUrl?: string }; message?: string } = await response.json().catch(() => ({}));
    if (!response.ok || !json.data?.checkoutUrl) throw new Error(json.message ?? "La page de paiement n'est pas disponible. Réessayez dans un instant.");
    return json.data.checkoutUrl;
  },
};

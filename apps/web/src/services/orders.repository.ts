import type { OrderDto, OrderHistoryPageResponse } from "@42markets/contracts";
import type { ActiveOrder, OrderHistoryEntry } from "@/src/domain/orders";
import { toActiveOrder, toOrderHistoryEntry } from "@/src/services/order-mapping";

/** One page of the customer's orders, newest first. */
export interface OrderHistorySummary {
  entries: OrderHistoryEntry[];
  nextCursor: number | null;
  totalCount: number;
}

export interface OrdersRepository {
  getActiveOrder(): Promise<ActiveOrder | null>;
  getOrderHistory(page?: { cursor?: number; limit?: number }): Promise<OrderHistorySummary>;
}

/**
 * Real implementation, client-side (used by `useActiveOrder`/
 * `useOrderHistory`) — `GET /api/orders/active` and `GET /api/orders`, thin
 * Next.js routes proxying apps/api. No `userId` parameter anymore: the
 * backend derives the owner from the authenticated session, never a
 * client-supplied id (see apps/api's OrdersController).
 */
export const ordersRepository: OrdersRepository = {
  async getActiveOrder() {
    const response = await fetch("/api/orders/active", { cache: "no-store" });
    if (!response.ok) return null;
    const json: { data: OrderDto | null } = await response.json();
    return json.data ? toActiveOrder(json.data) : null;
  },

  async getOrderHistory({ cursor = 0, limit } = {}) {
    const params = new URLSearchParams({ cursor: String(cursor) });
    if (limit) params.set("limit", String(limit));
    const response = await fetch(`/api/orders?${params.toString()}`, { cache: "no-store" });
    if (!response.ok) return { entries: [], nextCursor: null, totalCount: 0 };
    const json: { data: OrderHistoryPageResponse } = await response.json();
    return { entries: json.data.orders.map(toOrderHistoryEntry), nextCursor: json.data.nextCursor, totalCount: json.data.totalCount };
  },
};

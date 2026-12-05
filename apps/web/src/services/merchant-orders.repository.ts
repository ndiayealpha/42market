import type { MerchantActivityResponse, MerchantOrderDto, MerchantOrdersPageResponse, MerchantStatsResponse, UpdateMerchantOrderRequest } from "@42markets/contracts";

import type { MerchantOrder, MerchantOrderItem, OrderFilter } from "@/src/domain/merchant-orders";
import { merchantApi, MerchantApiError } from "@/src/lib/backend/merchant-api";

export interface MerchantOrdersPage {
  orders: MerchantOrder[];
  nextCursor: number | null;
  totalCount: number;
}

export interface GetMerchantOrdersParams {
  filter: OrderFilter;
  /** Order number or customer name. */
  search?: string;
  cursor?: number;
  limit?: number;
}

/** The dashboard's figures and the chips' counts — computed by apps/api over every order of the shop. */
export type MerchantStats = MerchantStatsResponse;

export interface MerchantOrderRepository {
  /** One page of a Commandes chip, filtered and searched server-side. */
  getOrdersPage(params: GetMerchantOrdersParams): Promise<MerchantOrdersPage>;
  getStats(): Promise<MerchantStats>;
  /** New orders / customer cancellations since `since` (the previous response's `untilIso`). */
  getActivity(since?: string): Promise<MerchantActivityResponse>;
  getOrder(id: string): Promise<MerchantOrder | null>;
  updateOrder(id: string, patch: Partial<Omit<MerchantOrder, "id" | "items">>): Promise<MerchantOrder>;
  updateOrderItem(orderId: string, itemId: string, patch: Partial<MerchantOrderItem>): Promise<MerchantOrder>;
  /** Hands the order over: apps/api checks the customer's 6-digit pickup code. */
  completePickup(id: string, pin: string): Promise<MerchantOrder>;
}

export function toMerchantOrder(dto: MerchantOrderDto): MerchantOrder {
  return {
    id: dto.id,
    number: dto.number,
    customerName: dto.customerName,
    status: dto.status,
    isUrgent: dto.isUrgent,
    pickupAtIso: dto.pickupAtIso,
    receivedAtIso: dto.receivedAtIso,
    note: dto.note ?? undefined,
    refusalReasonId: dto.refusalReasonId ?? undefined,
    cancelledBy: dto.cancelledBy ?? undefined,
    paymentMethod: dto.paymentMethod,
    paymentStatus: dto.paymentStatus,
    items: dto.items.map((item) => ({
      id: item.id,
      name: item.name,
      image: { src: item.imageUrl ?? undefined, alt: item.name },
      quantity: item.quantity,
      unitLabel: item.unitLabel,
      unitPrice: item.unitPrice,
      isAvailable: item.isAvailable,
      isPacked: item.isPacked,
    })),
  };
}

/** The active shop's orders (`/api/merchant/orders*` → apps/api, membership-checked). */
export const merchantOrderRepository: MerchantOrderRepository = {
  async getOrdersPage({ filter, search, cursor = 0, limit }) {
    const params = new URLSearchParams({ filtre: filter, cursor: String(cursor) });
    if (search?.trim()) params.set("q", search.trim());
    if (limit) params.set("limit", String(limit));
    const data = await merchantApi<MerchantOrdersPageResponse>(`orders?${params.toString()}`);
    return { orders: data.orders.map(toMerchantOrder), nextCursor: data.nextCursor, totalCount: data.totalCount };
  },

  async getStats() {
    return merchantApi<MerchantStatsResponse>("stats");
  },

  async getActivity(since) {
    return merchantApi<MerchantActivityResponse>(since ? `activity?since=${encodeURIComponent(since)}` : "activity");
  },

  async getOrder(id) {
    try {
      return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(id)}`));
    } catch (error) {
      if (error instanceof MerchantApiError && error.status === 404) return null;
      throw error;
    }
  },

  /** Only status transitions exist server-side (the API validates each one). */
  async updateOrder(id, patch) {
    // "termine" needs the customer's code: see `completePickup`.
    if (!patch.status || patch.status === "a-preparer" || patch.status === "termine") {
      throw new MerchantApiError("Action non prise en charge.", 400, "UNSUPPORTED_PATCH");
    }
    const body = patch.status === "refuse" ? { status: "refuse", refusalReasonId: patch.refusalReasonId } : { status: patch.status };
    return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(id)}`, { method: "PATCH", body }));
  },

  async completePickup(id, pin) {
    const body: UpdateMerchantOrderRequest = { status: "termine", pin };
    return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(id)}`, { method: "PATCH", body }));
  },

  async updateOrderItem(orderId, itemId, patch) {
    const body = {
      ...(patch.isAvailable !== undefined ? { isAvailable: patch.isAvailable } : {}),
      ...(patch.isPacked !== undefined ? { isPacked: patch.isPacked } : {}),
    };
    return toMerchantOrder(
      await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}`, { method: "PATCH", body })
    );
  },
};

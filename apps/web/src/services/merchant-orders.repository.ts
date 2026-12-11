import {
  IMAGE_UPLOAD_RULES,
  type MerchantActivityResponse,
  type MerchantAlertTestResult,
  type MerchantOrderDto,
  type MerchantOrdersPageResponse,
  type MerchantPickupCheckRequest,
  type MerchantStatsResponse,
  type UpdateMerchantOrderRequest,
} from "@42markets/contracts";

import type { MerchantOrder, MerchantOrderItem, OrderFilter, OrderSlotCounts, OrderSlot, OrderState } from "@/src/domain/merchant-orders";
import { merchantApi, MerchantApiError } from "@/src/lib/backend/merchant-api";

export interface MerchantOrdersPage {
  orders: MerchantOrder[];
  nextCursor: number | null;
  totalCount: number;
  /** Orders per "créneau" for this chip + search (absent from older responses). */
  slotCounts?: OrderSlotCounts;
}

export interface GetMerchantOrdersParams {
  filter: OrderFilter;
  /** Order number or customer name. */
  search?: string;
  /** Filters panel. */
  slot?: OrderSlot;
  states?: OrderState[];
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
  /** "Envoyer une alerte test": a new-order push and e-mail to the member asking. */
  sendTestAlert(): Promise<MerchantAlertTestResult>;
  getOrder(id: string): Promise<MerchantOrder | null>;
  updateOrder(id: string, patch: Partial<Omit<MerchantOrder, "id" | "items">>): Promise<MerchantOrder>;
  updateOrderItem(orderId: string, itemId: string, patch: Partial<MerchantOrderItem>): Promise<MerchantOrder>;
  /** Hands the order over: apps/api checks the customer's 6-digit pickup code. */
  completePickup(id: string, pin: string): Promise<MerchantOrder>;
  /** Checks a pickup code before the handover — for one order, or among the shop's ready orders. */
  checkPickup(request: MerchantPickupCheckRequest): Promise<MerchantOrder>;
  /** Marks articles unavailable and tells the customer; the rest of the order goes on. */
  markItemsUnavailable(orderId: string, itemIds: string[]): Promise<MerchantOrder>;
  uploadPackingPhoto(orderId: string, file: File): Promise<MerchantOrder>;
  removePackingPhoto(orderId: string): Promise<MerchantOrder>;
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
    readyAtIso: dto.readyAtIso ?? undefined,
    closedAtIso: dto.closedAtIso ?? undefined,
    handedOverBy: dto.handedOverBy ?? undefined,
    packingPhoto: dto.packingPhotoUrl && dto.packingPhotoAtIso ? { src: dto.packingPhotoUrl, takenAtIso: dto.packingPhotoAtIso } : undefined,
    acceptanceDeadlineIso: dto.acceptanceDeadlineIso ?? undefined,
    acceptanceExpired: dto.acceptanceExpired,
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
  async getOrdersPage({ filter, search, slot, states, cursor = 0, limit }) {
    const params = new URLSearchParams({ filtre: filter, cursor: String(cursor) });
    if (search?.trim()) params.set("q", search.trim());
    if (slot && slot !== "tous") params.set("creneau", slot);
    if (states && states.length > 0) params.set("etat", states.join(","));
    if (limit) params.set("limit", String(limit));
    const data = await merchantApi<MerchantOrdersPageResponse>(`orders?${params.toString()}`);
    return { orders: data.orders.map(toMerchantOrder), nextCursor: data.nextCursor, totalCount: data.totalCount, slotCounts: data.slotCounts };
  },

  async getStats() {
    return merchantApi<MerchantStatsResponse>("stats");
  },

  async getActivity(since) {
    return merchantApi<MerchantActivityResponse>(since ? `activity?since=${encodeURIComponent(since)}` : "activity");
  },

  async sendTestAlert() {
    return merchantApi<MerchantAlertTestResult>("alerts/test", { method: "POST" });
  },

  async getOrder(id) {
    try {
      return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(id)}`));
    } catch (error) {
      if (error instanceof MerchantApiError && error.status === 404) return null;
      throw error;
    }
  },

  /** Only status transitions exist server-side (the API validates each one). "a-preparer" = accepting a new order. */
  async updateOrder(id, patch) {
    // "termine" needs the customer's code: see `completePickup`.
    if (!patch.status || patch.status === "a-accepter" || patch.status === "termine") {
      throw new MerchantApiError("Action non prise en charge.", 400, "UNSUPPORTED_PATCH");
    }
    const body = patch.status === "refuse" ? { status: "refuse", refusalReasonId: patch.refusalReasonId } : { status: patch.status };
    return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(id)}`, { method: "PATCH", body }));
  },

  async completePickup(id, pin) {
    const body: UpdateMerchantOrderRequest = { status: "termine", pin };
    return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(id)}`, { method: "PATCH", body }));
  },

  async checkPickup(request) {
    return toMerchantOrder(await merchantApi<MerchantOrderDto>("orders/pickup-check", { method: "POST", body: request }));
  },

  async markItemsUnavailable(orderId, itemIds) {
    return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(orderId)}/unavailable-items`, { method: "POST", body: { itemIds } }));
  },

  /** Same rules as apps/api (`IMAGE_UPLOAD_RULES`), checked here first to fail fast. */
  async uploadPackingPhoto(orderId, file) {
    if (!(IMAGE_UPLOAD_RULES.mimeTypes as readonly string[]).includes(file.type)) throw new MerchantApiError("Photo : JPEG, PNG ou WebP uniquement.", 400, "FILE_TYPE_NOT_ALLOWED");
    if (file.size > IMAGE_UPLOAD_RULES.maxBytes) {
      throw new MerchantApiError(`Photo : ${Math.round(IMAGE_UPLOAD_RULES.maxBytes / 1024 / 1024)} Mo maximum.`, 400, "FILE_TOO_LARGE");
    }
    const body = new FormData();
    body.append("file", file);
    let response: Response;
    try {
      response = await fetch(`/api/merchant/orders/${encodeURIComponent(orderId)}/packing-photo`, { method: "POST", body });
    } catch {
      throw new MerchantApiError("L'envoi a échoué. Vérifiez votre connexion et réessayez.", 0, "NETWORK");
    }
    const json: { data?: MerchantOrderDto; message?: string; code?: string } = await response.json().catch(() => ({}));
    if (!response.ok || !json.data) throw new MerchantApiError(json.message ?? "L'envoi a échoué. Réessayez dans un instant.", response.status, json.code);
    return toMerchantOrder(json.data);
  },

  async removePackingPhoto(orderId) {
    return toMerchantOrder(await merchantApi<MerchantOrderDto>(`orders/${encodeURIComponent(orderId)}/packing-photo`, { method: "DELETE" }));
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

import { MERCHANT_ORDERS } from "@/src/data/merchant-orders.mock";
import type { MerchantOrder, MerchantOrderItem } from "@/src/domain/merchant-orders";

export interface MerchantOrderRepository {
  getOrders(): Promise<MerchantOrder[]>;
  getOrder(id: string): Promise<MerchantOrder | null>;
  updateOrder(id: string, patch: Partial<Omit<MerchantOrder, "id" | "items">>): Promise<MerchantOrder>;
  updateOrderItem(orderId: string, itemId: string, patch: Partial<MerchantOrderItem>): Promise<MerchantOrder>;
}

function delay(ms = 150): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Mutable module-level copy — same pattern as `mockMerchantStockRepository`.
const ordersStore: MerchantOrder[] = MERCHANT_ORDERS.map((order) => ({ ...order, items: order.items.map((item) => ({ ...item })) }));

export const mockMerchantOrderRepository: MerchantOrderRepository = {
  async getOrders() {
    await delay();
    return ordersStore.map((order) => ({ ...order, items: order.items.map((item) => ({ ...item })) }));
  },

  async getOrder(id) {
    await delay();
    const found = ordersStore.find((order) => order.id === id);
    return found ? { ...found, items: found.items.map((item) => ({ ...item })) } : null;
  },

  async updateOrder(id, patch) {
    await delay();
    const index = ordersStore.findIndex((order) => order.id === id);
    if (index === -1) throw new Error(`Unknown order: ${id}`);
    const updated = { ...ordersStore[index], ...patch };
    ordersStore[index] = updated;
    return { ...updated, items: updated.items.map((item) => ({ ...item })) };
  },

  async updateOrderItem(orderId, itemId, patch) {
    await delay();
    const orderIndex = ordersStore.findIndex((order) => order.id === orderId);
    if (orderIndex === -1) throw new Error(`Unknown order: ${orderId}`);
    const order = ordersStore[orderIndex];
    const items = order.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item));
    const updated = { ...order, items };
    ordersStore[orderIndex] = updated;
    return { ...updated, items: updated.items.map((item) => ({ ...item })) };
  },
};

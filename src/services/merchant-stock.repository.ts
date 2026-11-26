import { MERCHANT_STOCK_ITEMS } from "@/src/data/merchant-stock.mock";
import type { MerchantStockItem } from "@/src/domain/merchant-stock";

export interface MerchantStockRepository {
  getItems(): Promise<MerchantStockItem[]>;
  getItem(id: string): Promise<MerchantStockItem | null>;
  updateItem(id: string, patch: Partial<MerchantStockItem>): Promise<MerchantStockItem>;
}

function delay(ms = 150): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Mutable module-level copy — stands in for a real backend across calls within one session, same pattern as `mockNotificationsRepository`.
const itemsStore: MerchantStockItem[] = MERCHANT_STOCK_ITEMS.map((item) => ({ ...item }));

export const mockMerchantStockRepository: MerchantStockRepository = {
  async getItems() {
    await delay();
    return itemsStore.map((item) => ({ ...item }));
  },

  async getItem(id) {
    await delay();
    const found = itemsStore.find((item) => item.id === id);
    return found ? { ...found } : null;
  },

  async updateItem(id, patch) {
    await delay();
    const index = itemsStore.findIndex((item) => item.id === id);
    if (index === -1) throw new Error(`Unknown stock item: ${id}`);
    const updated = { ...itemsStore[index], ...patch };
    itemsStore[index] = updated;
    return { ...updated };
  },
};

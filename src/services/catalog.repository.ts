import type { PreorderCampaign } from "@/src/domain/preorder";
import type { Store } from "@/src/domain/store";
import { CITY_STORES, NEARBY_STORES } from "@/src/data/stores.mock";
import { PREORDER_CAMPAIGNS } from "@/src/data/preorders.mock";

/** What the home-page hooks depend on — not a concrete implementation, so swapping the mock for a real API later never touches a component. */
export interface CatalogRepository {
  /** The deduplicated union of every known store — both the home page's single "Épiceries près de vous" list and the "Toutes les épiceries" listing filter/sort this one list. */
  getAllStores(): Promise<Store[]>;
  getPreorderCampaigns(): Promise<PreorderCampaign[]>;
}

export const mockCatalogRepository: CatalogRepository = {
  async getAllStores() {
    const byId = new Map([...NEARBY_STORES, ...CITY_STORES].map((store) => [store.id, store]));
    return Array.from(byId.values());
  },
  async getPreorderCampaigns() {
    return PREORDER_CAMPAIGNS;
  },
};

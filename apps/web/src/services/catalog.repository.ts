import type { PreorderCampaign } from "@/src/domain/preorder";
import type { Store } from "@/src/domain/store";
import { PREORDER_CAMPAIGNS } from "@/src/data/preorders.mock";
import { shopsApi } from "@/src/services/shops.api";

/** What the home-page hooks depend on — not a concrete implementation, so swapping a source never touches a component. */
export interface CatalogRepository {
  /** Every listed (ACTIVE) épicerie — both the home page's "Épiceries près de vous" list and the "Toutes les épiceries" listing filter/sort this one list. */
  getAllStores(): Promise<Store[]>;
  getPreorderCampaigns(): Promise<PreorderCampaign[]>;
}

/** Stores come from the database (apps/api `GET /shops`); preorder campaigns are still a fixture. */
export const catalogRepository: CatalogRepository = {
  getAllStores: () => shopsApi.list(),
  async getPreorderCampaigns() {
    return PREORDER_CAMPAIGNS;
  },
};

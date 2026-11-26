import { MERCHANT_STORE_PROFILE } from "@/src/data/merchant-profile.mock";
import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";

export interface MerchantProfileRepository {
  getProfile(): Promise<MerchantStoreProfile>;
  updateProfile(patch: Partial<MerchantStoreProfile>): Promise<MerchantStoreProfile>;
}

function delay(ms = 150): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Mutable module-level copy — stands in for a real backend across calls within one session, same pattern as `mockMerchantStockRepository`.
let profileStore: MerchantStoreProfile = { ...MERCHANT_STORE_PROFILE };

export const mockMerchantProfileRepository: MerchantProfileRepository = {
  async getProfile() {
    await delay();
    return { ...profileStore };
  },

  async updateProfile(patch) {
    await delay();
    profileStore = { ...profileStore, ...patch };
    return { ...profileStore };
  },
};

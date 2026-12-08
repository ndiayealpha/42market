import type { MerchantPayoutsLinkResponse, MerchantPayoutsResponse } from "@42markets/contracts";

import { merchantApi } from "@/src/lib/backend/merchant-api";

/** The active shop's Stripe Connect account — `/api/merchant/payouts*` → apps/api (which alone talks to Stripe). */
export const merchantPayoutsRepository = {
  /** The status as last synced by apps/api. */
  get(): Promise<MerchantPayoutsResponse> {
    return merchantApi<MerchantPayoutsResponse>("payouts");
  },
  /** "Actualiser le statut": apps/api re-reads the account from Stripe. */
  sync(): Promise<MerchantPayoutsResponse> {
    return merchantApi<MerchantPayoutsResponse>("payouts/sync", { method: "POST" });
  },
  /** A single-use Stripe onboarding URL (opens the shop's Stripe account the first time). */
  async onboardingUrl(): Promise<string> {
    return (await merchantApi<MerchantPayoutsLinkResponse>("payouts/onboarding-link", { method: "POST" })).url;
  },
};

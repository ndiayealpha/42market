import type { ShopReadinessDto } from "@42markets/contracts";

import { merchantApi } from "@/src/lib/backend/merchant-api";

/** The active shop's "prête à recevoir des commandes" checklist, opening and pause (apps/api `/merchant/shops/:id/readiness|open|pause|resume`). */
export const shopReadinessRepository = {
  get: () => merchantApi<ShopReadinessDto>("readiness"),
  open: () => merchantApi<ShopReadinessDto>("open", { method: "POST" }),
  pause: () => merchantApi<ShopReadinessDto>("pause", { method: "POST" }),
  resume: () => merchantApi<ShopReadinessDto>("resume", { method: "POST" }),
};

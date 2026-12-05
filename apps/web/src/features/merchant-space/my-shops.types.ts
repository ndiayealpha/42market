import type { MyShopDto } from "@42markets/contracts";

/** One shop the signed-in user belongs to — `myShopSchema` in @42markets/contracts. */
export type MyShop = MyShopDto;

export const SHOP_ROLE_LABELS: Record<MyShop["role"], string> = {
  OWNER: "Propriétaire",
  MANAGER: "Gérant",
  MEMBER: "Équipe",
};

export const SHOP_STATUS_LABELS: Record<MyShop["status"], string> = {
  PENDING: "En attente de validation",
  ACTIVE: "En ligne",
  SUSPENDED: "Suspendue",
};

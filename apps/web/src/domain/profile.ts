export type LoyaltyTier = "none" | "vip";

/**
 * The loyalty program's real rule (apps/api AccountService.getProfile): 1
 * point per euro of orders collected. Points only — no cashback or
 * vouchers exist, so none is promised.
 */
export const LOYALTY_PROGRAM_CONFIG = {
  pointsPerEuro: 1,
  /** Loyalty points (1 per euro of collected orders, computed by apps/api) from which a customer is "vip". */
  vipThresholdPoints: 100,
};

export function getLoyaltyTier(loyaltyPoints: number): LoyaltyTier {
  return loyaltyPoints >= LOYALTY_PROGRAM_CONFIG.vipThresholdPoints ? "vip" : "none";
}

/**
 * Profile/loyalty data about a user, fetched by id. Deliberately NOT
 * merged into `SessionUser` (the signed session-cookie payload, see
 * `src/features/auth/types/session.types.ts`): bio/points/city change
 * far more often than identity and would bloat/stale the cookie. This
 * is not a second "User" identity type — it's profile detail keyed by
 * the same `id`, fetched through its own repository/hook.
 */
export interface ProfileDetails {
  id: string;
  avatarSrc?: string;
  bio: string;
  /** ISO date (first day of the join month is fine — only month/year are shown). */
  memberSinceIso: string;
  city: string;
  department: string;
  loyaltyTier: LoyaltyTier;
  isVerified: boolean;
}

export interface ProfileStats {
  ordersCount: number;
  favoritesCount: number;
  loyaltyPoints: number;
}

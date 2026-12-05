import type { AccountProfileResponse as AccountProfileDto } from "@42markets/contracts";

import { getLoyaltyTier, type ProfileDetails, type ProfileStats } from "@/src/domain/profile";
import type { ReferenceStore } from "@/src/domain/reference-store";
import type { Terroir } from "@/src/domain/terroir";
import { ADMIN_TERROIRS, TERROIRS } from "@/src/data/profile.mock";

export type { AccountProfileResponse as AccountProfileDto } from "@42markets/contracts";

/**
 * Editorial terroir sheets (photo, cities, flagship products) — content,
 * not user data. Which ones a user sees is decided by real data: the
 * origins of the products they've actually ordered.
 */
const TERROIR_SHEETS: Terroir[] = [...TERROIRS, ...ADMIN_TERROIRS].filter(
  (sheet, index, all) => all.findIndex((other) => other.country === sheet.country) === index
);

const normalize = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function toProfileDetails(userId: string, dto: AccountProfileDto): ProfileDetails {
  return {
    id: userId,
    bio: "",
    memberSinceIso: dto.memberSinceIso,
    // No home address is stored for a user — shown as absent, never guessed.
    city: "",
    department: "",
    loyaltyTier: getLoyaltyTier(dto.stats.loyaltyPoints),
    isVerified: dto.isVerified,
  };
}

export function toProfileStats(dto: AccountProfileDto): ProfileStats {
  return dto.stats;
}

export function toTerroirs(dto: AccountProfileDto): Terroir[] {
  const origins = new Set(dto.orderedOrigins.map(normalize));
  return TERROIR_SHEETS.filter((sheet) => origins.has(normalize(sheet.country))).map((sheet) => ({ ...sheet, isActive: true }));
}

export function toReferenceStore(dto: AccountProfileDto): ReferenceStore | null {
  const store = dto.referenceStore;
  if (!store || !store.pickupStartIso || !store.pickupEndIso) return null;
  return { name: store.name, address: store.address, pickupStartIso: store.pickupStartIso, pickupEndIso: store.pickupEndIso };
}

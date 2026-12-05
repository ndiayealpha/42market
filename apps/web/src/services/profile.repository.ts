import type { ProfileDetails, ProfileStats } from "@/src/domain/profile";
import type { ReferenceStore } from "@/src/domain/reference-store";
import type { Terroir } from "@/src/domain/terroir";
import { TERROIR_SUGGESTION_LABEL } from "@/src/data/profile.mock";
import { type AccountProfileDto, toProfileDetails, toProfileStats, toReferenceStore, toTerroirs } from "@/src/services/account-profile.mapping";

export interface TerroirsSummary {
  terroirs: Terroir[];
  suggestionLabel: string;
}

export interface ProfileRepository {
  getProfile(userId: string): Promise<ProfileDetails | null>;
  getStats(userId: string): Promise<ProfileStats | null>;
  getTerroirs(userId: string): Promise<TerroirsSummary>;
  /** `null` before a first order (N5's EmptyState). */
  getReferenceStore(userId: string): Promise<ReferenceStore | null>;
}

/** The 4 profile hooks mount together — share one in-flight request instead of 4. */
let inFlight: Promise<AccountProfileDto | null> | null = null;

function loadProfile(): Promise<AccountProfileDto | null> {
  inFlight ??= fetch("/api/account/profile", { cache: "no-store" })
    .then(async (response) => (response.ok ? ((await response.json()) as { data: AccountProfileDto }).data : null))
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Client-side: `GET /api/account/profile` → apps/api, computed from the
 * signed-in user's real rows (orders, favorites…). The session decides
 * whose profile it is — `userId` only keys the caller's cache. Server
 * Components use `getAccountProfile` (account-profile.server.ts) instead.
 */
export const profileRepository: ProfileRepository = {
  async getProfile(userId) {
    const dto = await loadProfile();
    return dto ? toProfileDetails(userId, dto) : null;
  },
  async getStats() {
    const dto = await loadProfile();
    return dto ? toProfileStats(dto) : null;
  },
  async getTerroirs() {
    const dto = await loadProfile();
    return { terroirs: dto ? toTerroirs(dto) : [], suggestionLabel: TERROIR_SUGGESTION_LABEL };
  },
  async getReferenceStore() {
    const dto = await loadProfile();
    return dto ? toReferenceStore(dto) : null;
  },
};

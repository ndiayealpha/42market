import type { ProfileDetails } from "@/src/domain/profile";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { type AccountProfileDto, toProfileDetails } from "@/src/services/account-profile.mapping";

/** Server Components only (a relative fetch doesn't resolve server-side) — same data as `profileRepository.getProfile`. */
export async function getAccountProfile(userId: string): Promise<ProfileDetails | null> {
  const response = await callBackend("/api/v1/account/profile");
  if (!response || !response.ok) return null;
  const json: { data: AccountProfileDto } = await response.json();
  return toProfileDetails(userId, json.data);
}

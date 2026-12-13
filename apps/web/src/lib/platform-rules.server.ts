import { DEFAULT_PLATFORM_RULES, type PlatformRules, platformRulesShapeSchema } from "@42markets/contracts";

import { publicApiUrl } from "@/src/lib/backend/public-fetch";

/** Cache tag of the rules: the admin proxy expires it as soon as the team saves new ones. */
export const PLATFORM_RULES_TAG = "platform-rules";

/**
 * The order rules in force (commission, pickup lead time, slot length,
 * express time…), read from apps/api — cached a minute, expired at once by
 * an admin save. Falls back to the historical defaults if the API can't
 * be reached, so a page never fails because of it (the API still enforces
 * the real rules at checkout).
 */
export async function getPlatformRules(): Promise<PlatformRules> {
  try {
    const response = await fetch(publicApiUrl("/platform/rules"), { next: { revalidate: 60, tags: [PLATFORM_RULES_TAG] } });
    if (!response.ok) return DEFAULT_PLATFORM_RULES;
    const parsed = platformRulesShapeSchema.safeParse(((await response.json()) as { data?: unknown }).data);
    return parsed.success ? parsed.data : DEFAULT_PLATFORM_RULES;
  } catch {
    return DEFAULT_PLATFORM_RULES;
  }
}

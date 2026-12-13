import { DEFAULT_PLATFORM_RULES, type PlatformRules } from "@42markets/contracts";
import { Injectable, Logger } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";

const SETTINGS_ID = "platform";
/** apps/api and apps/worker each cache the rules this long: an admin change reaches every process within it. */
const CACHE_TTL_MS = 30_000;

export interface PlatformRulesSnapshot {
  rules: PlatformRules;
  updatedAt: Date | null;
  updatedById: string | null;
}

/**
 * The order rules the platform team edits (`platform_settings`, one row):
 * commission, acceptance delay and reminder, pickup lead / slot length /
 * express time / days ahead. Read on hot paths (checkout, sweeps), so kept
 * in memory for a few seconds; a write refreshes this process at once.
 * Falls back to the historical defaults if the row is missing.
 */
@Injectable()
export class PlatformRulesService {
  private readonly logger = new Logger(PlatformRulesService.name);
  private cached: { snapshot: PlatformRulesSnapshot; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<PlatformRules> {
    return (await this.snapshot()).rules;
  }

  async snapshot(): Promise<PlatformRulesSnapshot> {
    const now = Date.now();
    if (this.cached && this.cached.expiresAt > now) return this.cached.snapshot;
    const row = await this.prisma.client.platformSettings.findUnique({ where: { id: SETTINGS_ID } });
    const snapshot: PlatformRulesSnapshot = row
      ? {
          rules: {
            commissionPercent: row.commissionPercent,
            acceptanceMinutes: row.acceptanceMinutes,
            acceptanceReminderMinutes: row.acceptanceReminderMinutes,
            pickupLeadMinutes: row.pickupLeadMinutes,
            slotDurationMinutes: row.slotDurationMinutes,
            expressReadyMinutes: row.expressReadyMinutes,
            maxDaysAhead: row.maxDaysAhead,
          },
          updatedAt: row.updatedById ? row.updatedAt : null,
          updatedById: row.updatedById,
        }
      : { rules: { ...DEFAULT_PLATFORM_RULES }, updatedAt: null, updatedById: null };
    this.cached = { snapshot, expiresAt: now + CACHE_TTL_MS };
    return snapshot;
  }

  /** Saves every rule (already validated by `updatePlatformRulesSchema`) and logs what changed. */
  async update(rules: PlatformRules, adminId: string): Promise<PlatformRulesSnapshot> {
    const before = await this.snapshot();
    await this.prisma.client.platformSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...rules, updatedById: adminId },
      update: { ...rules, updatedById: adminId },
    });
    const changes = (Object.keys(rules) as Array<keyof PlatformRules>).filter((key) => before.rules[key] !== rules[key]).map((key) => `${key} ${before.rules[key]} → ${rules[key]}`);
    this.logger.log(`Admin ${adminId} updated the platform rules: ${changes.join(", ") || "no change"}`);
    this.cached = null;
    return this.snapshot();
  }

  /** Tests: forget the cached rules. */
  clearCache(): void {
    this.cached = null;
  }
}

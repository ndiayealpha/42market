import { Injectable, Logger } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service.js";

const SETTINGS_ID = "platform";

export interface SiteAccessSnapshot {
  restricted: boolean;
  updatedAt: Date | null;
  updatedById: string | null;
}

/**
 * The "Accès restreint" switch (`platform_settings.restricted_access`).
 * Read without cache: apps/web's proxy keeps it a few seconds itself, and
 * a switch must take effect right away. Off when the row is missing.
 */
@Injectable()
export class SiteAccessService {
  private readonly logger = new Logger(SiteAccessService.name);

  constructor(private readonly prisma: PrismaService) {}

  async snapshot(): Promise<SiteAccessSnapshot> {
    const row = await this.prisma.client.platformSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: { restrictedAccess: true, restrictedAccessUpdatedAt: true, restrictedAccessUpdatedById: true },
    });
    return { restricted: row?.restrictedAccess ?? false, updatedAt: row?.restrictedAccessUpdatedAt ?? null, updatedById: row?.restrictedAccessUpdatedById ?? null };
  }

  async set(restricted: boolean, adminId: string): Promise<SiteAccessSnapshot> {
    const data = { restrictedAccess: restricted, restrictedAccessUpdatedAt: new Date(), restrictedAccessUpdatedById: adminId };
    await this.prisma.client.platformSettings.upsert({ where: { id: SETTINGS_ID }, create: { id: SETTINGS_ID, ...data }, update: data });
    this.logger.log(`Admin ${adminId} turned restricted access ${restricted ? "on" : "off"}`);
    return this.snapshot();
  }
}

import { Injectable } from "@nestjs/common";
import type { AdminZoneDto, CreateAdminZoneRequest, UpdateAdminZoneRequest } from "@42markets/contracts";
import { Prisma } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { findZoneForPoint, type ZoneMatch } from "./zone-lookup.js";

interface ZoneRow {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  latitude: number;
  longitude: number;
  radius_km: number;
  is_active: boolean;
  shop_count: number;
  created_at: Date;
}

const point = (latitude: number, longitude: number) => Prisma.sql`ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography`;

@Injectable()
export class ZonesService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  findZoneForPoint(latitude: number, longitude: number): Promise<ZoneMatch | null> {
    return findZoneForPoint(this.db, latitude, longitude);
  }

  /** Every zone (active or not) with its shop count — the team's list. */
  async list(): Promise<AdminZoneDto[]> {
    return this.read();
  }

  async create(input: CreateAdminZoneRequest): Promise<AdminZoneDto> {
    await this.assertSlugFree(input.slug);
    const id = createId();
    // `center` is PostGIS, so the generated Client can't create the row.
    try {
      await this.db.$executeRaw`
        INSERT INTO zones (id, slug, name, center, radius_km, is_active)
        VALUES (${id}, ${input.slug}, ${input.name}, ${point(input.latitude, input.longitude)}, ${input.radiusKm}, ${input.isActive})`;
    } catch (error) {
      if (isUniqueViolation(error)) throw this.slugTaken();
      throw error;
    }
    return (await this.read(id))[0]!;
  }

  async update(id: string, patch: UpdateAdminZoneRequest): Promise<AdminZoneDto> {
    if (!(await this.db.zone.findUnique({ where: { id }, select: { id: true } }))) throw AppError.notFound("ZONE_NOT_FOUND", "Zone introuvable.");
    if (patch.slug !== undefined) await this.assertSlugFree(patch.slug, id);
    try {
      await this.db.$transaction(async (tx) => {
        await tx.zone.update({
          where: { id },
          data: {
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
            ...(patch.radiusKm !== undefined ? { radiusKm: patch.radiusKm } : {}),
            ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
          },
        });
        if (patch.latitude !== undefined && patch.longitude !== undefined) {
          await tx.$executeRaw`UPDATE zones SET center = ${point(patch.latitude, patch.longitude)}, updated_at = NOW() WHERE id = ${id}`;
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw this.slugTaken();
      throw error;
    }
    return (await this.read(id))[0]!;
  }

  private async read(id?: string): Promise<AdminZoneDto[]> {
    const rows = await this.db.$queryRaw<ZoneRow[]>`
      SELECT z.id, z.slug, z.name, z.country_code,
             ST_Y(z.center::geometry) AS latitude, ST_X(z.center::geometry) AS longitude,
             z.radius_km, z.is_active, z.created_at, COUNT(s.id)::int AS shop_count
      FROM zones z LEFT JOIN shops s ON s.zone_id = z.id
      ${id ? Prisma.sql`WHERE z.id = ${id}` : Prisma.empty}
      GROUP BY z.id
      ORDER BY z.name, z.id`;
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      countryCode: row.country_code,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      radiusKm: row.radius_km,
      isActive: row.is_active,
      shopCount: row.shop_count,
      createdAtIso: row.created_at.toISOString(),
    }));
  }

  private async assertSlugFree(slug: string, exceptId?: string): Promise<void> {
    const taken = await this.db.zone.findUnique({ where: { slug }, select: { id: true } });
    if (taken && taken.id !== exceptId) throw this.slugTaken();
  }

  private slugTaken(): AppError {
    return AppError.conflict("ZONE_SLUG_TAKEN", "Ce slug est déjà utilisé par une autre zone.", [{ field: "slug", message: "Slug déjà utilisé." }]);
  }
}

/** Prisma reports a unique violation as P2002 (and P2010 for raw SQL on some adapters). */
function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || (error.code === "P2010" && JSON.stringify(error.meta ?? {}).includes("23505")));
}

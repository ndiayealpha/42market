import { Injectable } from "@nestjs/common";
import {
  STANDARD_AISLES,
  type MerchantApplicationRequest,
  type MerchantApplicationResponse,
  openingHoursSchema,
  type ShopCategoryDto,
  type ShopDetailDto,
  type ShopSummaryDto,
} from "@42markets/contracts";
import { Prisma, type Shop } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { UploadsService } from "../storage/uploads.service.js";
import { LISTED_SHOP } from "./shop-visibility.js";
import { PlatformRulesService } from "../platform/platform-rules.service.js";

/** Saint-Étienne city center — the reference point for `distanceMeters` before the visitor shares a real position (the header's default "42000, Saint-Étienne"). */
const CITY_CENTER = { lat: 45.4397, lng: 4.3872 };

interface GeoRow {
  id: string;
  latitude: number;
  longitude: number;
  distance_meters: number;
}

/** "Épicerie du Monde !" → "epicerie-du-monde". */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

@Injectable()
export class ShopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
    private readonly platformRules: PlatformRulesService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /**
   * Every listed shop (approved and opened, see LISTED_SHOP). `location` is a PostGIS column the generated Client
   * can't read, so coordinates and distance come from one raw query; a shop
   * with no location yet can't be placed on the map or sorted by distance,
   * so it isn't listed until it has one.
   */
  async listActive(): Promise<ShopSummaryDto[]> {
    const shops = await this.db.shop.findMany({ where: LISTED_SHOP, orderBy: { name: "asc" } });
    const ids = shops.map((shop) => shop.id);
    const [geo, promos, ratings, rules] = await Promise.all([this.getGeo(ids), this.runningPromoCounts(ids), this.reviewStats(ids), this.platformRules.get()]);
    return shops.flatMap((shop) => {
      const point = geo.get(shop.id);
      return point ? [this.toSummary(shop, point, rules.expressReadyMinutes, promos.get(shop.id) ?? 0, ratings.get(shop.id))] : [];
    });
  }

  async getActiveBySlug(slug: string): Promise<ShopDetailDto> {
    const shop = await this.findActiveOrThrow(slug);
    const [geo, promos, ratings, rules] = await Promise.all([this.getGeo([shop.id]), this.runningPromoCounts([shop.id]), this.reviewStats([shop.id]), this.platformRules.get()]);
    const point = geo.get(shop.id);
    if (!point) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");

    return {
      ...this.toSummary(shop, point, rules.expressReadyMinutes, promos.get(shop.id) ?? 0, ratings.get(shop.id)),
      isIndependent: shop.isIndependent,
      phone: shop.phone,
      address: shop.street ? { street: shop.street, postalCode: shop.postalCode, city: shop.city } : null,
    };
  }

  async getCategories(slug: string): Promise<ShopCategoryDto[]> {
    const shop = await this.findActiveOrThrow(slug);
    const categories = await this.db.shopCategory.findMany({ where: { shopId: shop.id }, orderBy: { position: "asc" } });
    return categories.map((category) => ({
      slug: category.slug,
      label: category.label,
      hint: category.hint,
      promoSectionTitle: category.promoSectionTitle,
      variant: category.variant === "DEALS" ? "deals" : "default",
      imageUrl: category.imageUrl,
    }));
  }

  /**
   * Creates, in one transaction: the shop (PENDING — not listed until the
   * team checks the Kbis and activates it), the applicant as its OWNER
   * (`shop_members`), the standard aisles, and the application row. The
   * owner can prepare the catalog from the "Espace épicier" right away.
   */
  async apply(userId: string, input: MerchantApplicationRequest): Promise<MerchantApplicationResponse> {
    const existing = await this.db.merchantApplication.findUnique({ where: { siret: input.siret }, select: { id: true } });
    if (existing) throw this.siretConflict();

    if (input.kbisStorageKey) await this.uploads.assertOwnKbis(userId, input.kbisStorageKey);
    const slug = await this.nextFreeSlug(input.storeName);
    try {
      const application = await this.db.$transaction(async (tx) => {
        const shop = await tx.shop.create({
          data: {
            id: createId(),
            name: input.storeName,
            slug,
            status: "PENDING",
            street: input.address,
            postalCode: input.postalCode,
            city: input.city,
            // The counter phone customers see (and checkout requires); editable later in Profil épicerie.
            phone: input.phone,
            members: { create: { id: createId(), userId, role: "OWNER" } },
            categories: {
              create: STANDARD_AISLES.map((aisle, position) => ({
                id: createId(),
                slug: aisle.slug,
                label: aisle.label,
                hint: aisle.hint,
                variant: aisle.variant ?? "DEFAULT",
                promoSectionTitle: aisle.promoSectionTitle ?? null,
                position,
              })),
            },
          },
        });
        return tx.merchantApplication.create({
          data: {
            id: createId(),
            shopId: shop.id,
            managerName: input.managerName,
            email: input.email.toLowerCase(),
            phone: input.phone,
            siret: input.siret,
            specialties: input.specialties,
            services: input.services,
            estimatedReferenceCount: input.estimatedReferenceCount,
            plan: input.plan,
            kbisFileName: input.kbisFileName,
            kbisStorageKey: input.kbisStorageKey ?? null,
          },
        });
      });
      return { id: application.id, shopSlug: slug, createdAtIso: application.createdAt.toISOString() };
    } catch (error) {
      // Two submissions racing past the `findUnique` above.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw this.siretConflict();
      throw error;
    }
  }

  private siretConflict(): AppError {
    return AppError.conflict("SIRET_ALREADY_REGISTERED", "Une demande d'adhésion existe déjà pour ce numéro SIRET.", [
      { field: "siret", message: "Une demande existe déjà pour ce SIRET." },
    ]);
  }

  /** "loirivoire", then "loirivoire-2", "loirivoire-3"… */
  private async nextFreeSlug(storeName: string): Promise<string> {
    const base = slugify(storeName) || "epicerie";
    const taken = await this.db.shop.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } });
    const takenSlugs = new Set(taken.map((shop) => shop.slug));
    if (!takenSlugs.has(base)) return base;
    let suffix = 2;
    while (takenSlugs.has(`${base}-${suffix}`)) suffix += 1;
    return `${base}-${suffix}`;
  }

  private async findActiveOrThrow(slug: string): Promise<Shop> {
    const shop = await this.db.shop.findFirst({ where: { slug, ...LISTED_SHOP } });
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    return shop;
  }

  private async getGeo(ids: string[]): Promise<Map<string, GeoRow>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db.$queryRaw<GeoRow[]>`
      SELECT id,
             ST_Y(location::geometry) AS latitude,
             ST_X(location::geometry) AS longitude,
             ST_Distance(location, ST_SetSRID(ST_MakePoint(${CITY_CENTER.lng}, ${CITY_CENTER.lat}), 4326)::geography) AS distance_meters
      FROM shops
      WHERE id = ANY(${ids}) AND location IS NOT NULL
    `;
    return new Map(rows.map((row) => [row.id, row]));
  }

  /**
   * Products on sale right now, per shop — the card's promo pill. Same rule
   * as `product-rules.isPromoRunning` (a genuinely higher crossed-out price,
   * inside its optional window), on products a customer can actually buy.
   */
  private async runningPromoCounts(shopIds: string[]): Promise<Map<string, number>> {
    if (shopIds.length === 0) return new Map();
    const now = new Date();
    const rows = await this.db.product.groupBy({
      by: ["shopId"],
      where: {
        shopId: { in: shopIds },
        isActive: true,
        stockQuantity: { gt: 0 },
        compareAtPrice: { not: null, gt: this.db.product.fields.price },
        AND: [{ OR: [{ promoStartsAt: null }, { promoStartsAt: { lte: now } }] }, { OR: [{ promoEndsAt: null }, { promoEndsAt: { gte: now } }] }],
      },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.shopId, row._count._all]));
  }

  /**
   * Average and count of PUBLISHED reviews per shop (customers of collected
   * orders, see ReviewsService) — the old `rating`/`review_count` columns
   * only hold seed values and are not read.
   */
  private async reviewStats(shopIds: string[]): Promise<Map<string, { rating: number; reviewCount: number }>> {
    if (shopIds.length === 0) return new Map();
    const rows = await this.db.review.groupBy({
      by: ["shopId"],
      where: { shopId: { in: shopIds }, status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.shopId, { rating: Math.round((row._avg.rating ?? 0) * 10) / 10, reviewCount: row._count._all }]));
  }

  private toSummary(shop: Shop, point: GeoRow, expressReadyMinutes: number, runningPromos: number, reviews?: { rating: number; reviewCount: number }): ShopSummaryDto {
    const hours = openingHoursSchema.safeParse(shop.openingHours);
    return {
      slug: shop.slug,
      name: shop.name,
      description: shop.description,
      image: { url: shop.imageUrl, fit: shop.imageFit === "CONTAIN" ? "contain" : "cover" },
      // From PUBLISHED reviews only (0 / 0 = "pas encore d'avis").
      rating: reviews?.rating ?? 0,
      reviewCount: reviews?.reviewCount ?? 0,
      // The checkout's real express rule (ready this soon while the shop is open), not the seeded free column.
      pickupMinutes: expressReadyMinutes,
      city: shop.city,
      neighborhood: shop.neighborhood,
      coordinates: { latitude: Number(point.latitude), longitude: Number(point.longitude) },
      distanceMeters: Math.round(Number(point.distance_meters)),
      openingHours: hours.success ? hours.data : {},
      // Derived from the shop's real promotions — the `promo_*` columns were
      // free text no merchant screen edits, so they are no longer published.
      promo: runningPromos > 0 ? { label: `${runningPromos} produit${runningPromos > 1 ? "s" : ""} en promo`, icon: null, tone: "danger" } : null,
      acceptsOrders: shop.ordersPausedAt === null,
    };
  }
}

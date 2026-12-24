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
import { toShopServices } from "./shop-services.js";
import { PlatformRulesService } from "../platform/platform-rules.service.js";
import { SiretRegistryService } from "./siret-registry.service.js";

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
    private readonly platformRules: PlatformRulesService,
    private readonly siretRegistry: SiretRegistryService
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
    const [geo, promos, ratings, rules, origins] = await Promise.all([this.getGeo(ids), this.runningPromoCounts(ids), this.reviewStats(ids), this.platformRules.get(), this.productOrigins(ids)]);
    return shops.flatMap((shop) => {
      const point = geo.get(shop.id);
      return point ? [this.toSummary(shop, point, rules.expressReadyMinutes, promos.get(shop.id) ?? 0, ratings.get(shop.id), origins.get(shop.id))] : [];
    });
  }

  async getActiveBySlug(slug: string): Promise<ShopDetailDto> {
    const shop = await this.findActiveOrThrow(slug);
    const [geo, promos, ratings, rules, origins] = await Promise.all([this.getGeo([shop.id]), this.runningPromoCounts([shop.id]), this.reviewStats([shop.id]), this.platformRules.get(), this.productOrigins([shop.id])]);
    const point = geo.get(shop.id);
    if (!point) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");

    return {
      ...this.toSummary(shop, point, rules.expressReadyMinutes, promos.get(shop.id) ?? 0, ratings.get(shop.id), origins.get(shop.id)),
      isIndependent: shop.isIndependent,
      phone: shop.phone,
      address: shop.street ? { street: shop.street, postalCode: shop.postalCode, city: shop.city } : null,
    };
  }

  async getCategories(slug: string): Promise<ShopCategoryDto[]> {
    const shop = await this.findActiveOrThrow(slug);
    const [categories, sheets] = await Promise.all([
      this.db.shopCategory.findMany({ where: { shopId: shop.id }, orderBy: { position: "asc" } }),
      // Sub-aisles come from the reference sheets of what the shop actually lists — never an empty sub-aisle.
      this.db.product.findMany({
        where: { shopId: shop.id, isActive: true, catalogProduct: { subcategory: { not: null } } },
        select: { categoryId: true, catalogProduct: { select: { subcategory: true } } },
        distinct: ["categoryId", "catalogProductId"],
      }),
    ]);
    const subcategories = new Map<string, Set<string>>();
    for (const sheet of sheets) {
      const subcategory = sheet.catalogProduct?.subcategory;
      if (!subcategory) continue;
      const set = subcategories.get(sheet.categoryId) ?? new Set<string>();
      set.add(subcategory);
      subcategories.set(sheet.categoryId, set);
    }
    return categories.map((category) => ({
      subcategories: [...(subcategories.get(category.id) ?? [])].sort((a, b) => a.localeCompare(b, "fr")),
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
    await this.assertOpenEstablishment(input.siret);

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
            // Shown on the listing once open; editable later in Profil épicerie.
            services: toShopServices(input.services),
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

  /**
   * Sirene must know the SIRET as an open establishment. When the register
   * can't be reached the application still goes through: the team checks
   * the Kbis before activating the shop anyway.
   */
  private async assertOpenEstablishment(siret: string): Promise<void> {
    const check = await this.siretRegistry.check(siret);
    if (check.status === "not-found") {
      throw AppError.badRequest("SIRET_NOT_FOUND", "Ce numéro SIRET est introuvable au répertoire Sirene.", [
        { field: "siret", message: "SIRET introuvable au répertoire Sirene." },
      ]);
    }
    if (check.status === "closed") {
      throw AppError.badRequest("SIRET_CLOSED", "Cet établissement est fermé au répertoire Sirene.", [
        { field: "siret", message: "Établissement fermé au répertoire Sirene." },
      ]);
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

  /**
   * Per shop, the distinct origins its active products declare ("Côte d'Ivoire"…),
   * most frequent first — the listing's "Explorer par origine" filter. Free text
   * typed by the merchant, so only trimmed; empty values are skipped.
   */
  private async productOrigins(shopIds: string[]): Promise<Map<string, string[]>> {
    if (shopIds.length === 0) return new Map();
    const rows = await this.db.product.groupBy({
      by: ["shopId", "origin"],
      where: { shopId: { in: shopIds }, isActive: true, origin: { not: null } },
      _count: { _all: true },
    });
    const counts = new Map<string, Map<string, number>>();
    for (const row of rows) {
      const origin = row.origin?.trim();
      if (!origin) continue;
      const perShop = counts.get(row.shopId) ?? new Map<string, number>();
      perShop.set(origin, (perShop.get(origin) ?? 0) + row._count._all);
      counts.set(row.shopId, perShop);
    }
    return new Map(
      [...counts].map(([shopId, perShop]) => [shopId, [...perShop].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr")).map(([origin]) => origin)])
    );
  }

  private toSummary(
    shop: Shop,
    point: GeoRow,
    expressReadyMinutes: number,
    runningPromos: number,
    reviews?: { rating: number; reviewCount: number },
    origins: string[] = []
  ): ShopSummaryDto {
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
      // No opening day at all = no pickup slot can ever be offered: not orderable, like a paused shop.
      acceptsOrders: shop.ordersPausedAt === null && hours.success && Object.values(hours.data).some(Boolean),
      services: toShopServices(shop.services),
      origins,
    };
  }
}

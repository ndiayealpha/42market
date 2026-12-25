import { Injectable } from "@nestjs/common";
import {
  centsToEuros,
  eurosToCents,
  nextCursorOf,
  type MerchantAisleDto,
  type MerchantAntiGaspiSummaryDto,
  type MerchantFlashAlertResponse,
  type MerchantStockFilterDto,
  type MerchantStockItemDto,
  type MerchantStockPageResponse,
  type MerchantStockQuery,
  type MerchantStockSortDto,
  type ProductTagDto,
  type UpdateMerchantStockItemRequest,
} from "@42markets/contracts";
import { type Prisma, type Product, type ProductTag } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { displayablePromoWhere, getStockStatus, isNewProduct, isPromoRunning, isShortDated, NEW_PRODUCT_DAYS, runningPromoWhere, SHORT_DATED_DAYS, toTagDto } from "../catalog/product-rules.js";
import { AppError } from "../common/app-error.js";
import { parisDate, parisInstant } from "../common/paris-time.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { PushService } from "../push/push.service.js";
import { assertValidPromo } from "./promo-validation.js";
import type { ShopAccess } from "./shop-access.js";

/** Orders whose units are still promised to a customer. */
const OPEN_ORDER_STATUSES = ["PREPARING", "READY"] as const;

type ProductWithCategory = Product & {
  category: { slug: string; label: string };
  catalogProduct: { reference: string; brand: string | null; gtin: string | null } | null;
};

/** What a listing reads besides itself: its aisle and its global sheet's identifiers. */
const STOCK_ITEM_INCLUDE = {
  category: { select: { slug: true, label: true } },
  catalogProduct: { select: { reference: true, brand: true, gtin: true } },
} as const;

/** Sheet fields: copied from the global catalog on a linked listing, so the shop can't change them there. */
const SHEET_FIELDS = ["name", "description", "packagingLabel", "imageUrl"] as const;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A shop alerts its followers about a flash sale at most this often. */
const FLASH_ALERT_EVERY_MS = DAY_MS;

const toDate = (iso: string | null): Date | null => (iso ? new Date(iso) : null);

function shiftDate(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** `product-rules` as Prisma filters — keep both in step (the e2e tests check one against the other). */
function stockFilterWhere(fields: Prisma.ProductFieldRefs, now: Date): Record<MerchantStockFilterDto, Prisma.ProductWhereInput> {
  return {
    actifs: { isActive: true },
    "stock-bas": { isActive: true, stockQuantity: { gt: 0, lte: fields.lowStockThreshold } },
    rupture: { OR: [{ isActive: false }, { stockQuantity: { lte: 0 } }] },
    promo: runningPromoWhere(fields, now),
    "date-courte": { expiresAt: { not: null, lte: new Date(now.getTime() + SHORT_DATED_DAYS * DAY_MS) } },
    nouveautes: { createdAt: { gt: new Date(now.getTime() - NEW_PRODUCT_DAYS * DAY_MS) } },
  };
}

/** The web's `mur-a-point` ↔ Prisma's `MUR_A_POINT` (inverse of `toTagDto`). */
function toProductTag(tag: ProductTagDto): ProductTag {
  return tag.toUpperCase().replaceAll("-", "_") as ProductTag;
}

/** Ties always broken by name then id, so paging is stable. */
const STOCK_ORDER: Record<MerchantStockSortDto, Prisma.ProductOrderByWithRelationInput[]> = {
  rayon: [{ category: { position: "asc" } }, { name: "asc" }, { id: "asc" }],
  urgence: [{ stockQuantity: "asc" }, { name: "asc" }, { id: "asc" }],
  "prix-asc": [{ price: "asc" }, { name: "asc" }, { id: "asc" }],
  "prix-desc": [{ price: "desc" }, { name: "asc" }, { id: "asc" }],
  recent: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
};

@Injectable()
export class MerchantStockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /**
   * One page of a Stocks chip. The chips' predicates are `product-rules`'
   * (status, running promo, short-dated, new) written as SQL, so filtering
   * and counting happen in the database, not over the whole catalog.
   */
  async list(access: ShopAccess, query: MerchantStockQuery, now = new Date()): Promise<MerchantStockPageResponse> {
    const filters = stockFilterWhere(this.db.product.fields, now);
    const search: Prisma.ProductWhereInput = query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { sku: { contains: query.q, mode: "insensitive" } },
            { origin: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {};
    const where: Prisma.ProductWhereInput = {
      AND: [
        { shopId: access.shopId },
        filters[query.filtre],
        search,
        query.rayon ? { category: { slug: query.rayon } } : {},
        query.tag ? { tag: toProductTag(query.tag) } : {},
      ],
    };
    const chips = Object.keys(filters) as MerchantStockFilterDto[];

    const [rows, totalCount, summary, ...chipCounts] = await Promise.all([
      this.db.product.findMany({
        where,
        include: STOCK_ITEM_INCLUDE,
        orderBy: STOCK_ORDER[query.tri],
        skip: query.cursor,
        take: query.limit,
      }),
      this.db.product.count({ where }),
      this.summary(access.shopId),
      ...chips.map((chip) => this.db.product.count({ where: { AND: [{ shopId: access.shopId }, filters[chip]] } })),
    ]);
    const allocated = await this.allocatedByProduct(access.shopId, rows.map((row) => row.id));
    return {
      items: rows.map((row) => toStockItemDto(row, allocated.get(row.id) ?? 0, now)),
      nextCursor: nextCursorOf(query.cursor, query.limit, totalCount),
      totalCount,
      counts: Object.fromEntries(chips.map((chip, index) => [chip, chipCounts[index]])) as MerchantStockPageResponse["counts"],
      summary,
    };
  }

  /** The Stocks header figures (see `merchantStockPageResponseSchema.summary`). */
  private async summary(shopId: string): Promise<MerchantStockPageResponse["summary"]> {
    const [productCount, active] = await Promise.all([
      this.db.product.count({ where: { shopId } }),
      this.db.product.findMany({ where: { shopId, isActive: true }, select: { categoryId: true, price: true, stockQuantity: true, lowStockThreshold: true } }),
    ]);
    return {
      productCount,
      activeProductCount: active.length,
      activeAisleCount: new Set(active.map((row) => row.categoryId)).size,
      stockValue: Math.round(active.reduce((sum, row) => sum + row.price * Math.max(0, row.stockQuantity), 0) * 100) / 100,
      restockCount: active.filter((row) => row.stockQuantity <= row.lowStockThreshold).length,
    };
  }

  async get(access: ShopAccess, productId: string): Promise<MerchantStockItemDto> {
    const row = await this.findOwned(access.shopId, productId);
    const allocated = await this.allocatedByProduct(access.shopId, [row.id]);
    return toStockItemDto(row, allocated.get(row.id) ?? 0, new Date());
  }

  async update(access: ShopAccess, productId: string, patch: UpdateMerchantStockItemRequest): Promise<MerchantStockItemDto> {
    const current = await this.findOwned(access.shopId, productId);
    if (current.catalogProductId) {
      const changed = SHEET_FIELDS.filter((field) => patch[field] !== undefined && patch[field] !== current[field]);
      if (changed.length > 0) {
        const message = "Fiche produit partagée du catalogue 42 Markets : seuls le prix, le stock et la disponibilité sont modifiables.";
        throw AppError.badRequest("CATALOG_FIELDS_LOCKED", message, changed.map((field) => ({ field, message })));
      }
    }
    // Integer cents in, the app's 2-decimal euros stored.
    const newPrice = patch.priceCents !== undefined ? centsToEuros(patch.priceCents) : patch.price !== undefined ? centsToEuros(eurosToCents(patch.price)) : undefined;
    const price = newPrice ?? current.price;
    const compareAtPrice = patch.compareAtPrice !== undefined ? patch.compareAtPrice : current.compareAtPrice;
    const promoStartsAt = patch.promoStartsAtIso !== undefined ? toDate(patch.promoStartsAtIso) : current.promoStartsAt;
    const promoEndsAt = patch.promoEndsAtIso !== undefined ? toDate(patch.promoEndsAtIso) : current.promoEndsAt;
    assertValidPromo(
      { price, compareAtPrice, promoStartsAt, promoEndsAt },
      { pricing: newPrice !== undefined || patch.compareAtPrice !== undefined, window: patch.promoStartsAtIso !== undefined || patch.promoEndsAtIso !== undefined }
    );

    const data: Prisma.ProductUpdateInput = {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.packagingLabel !== undefined ? { packagingLabel: patch.packagingLabel } : {}),
      ...(newPrice !== undefined ? { price: newPrice } : {}),
      ...(patch.compareAtPrice !== undefined ? { compareAtPrice: patch.compareAtPrice } : {}),
      ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
      ...(patch.stockQuantity !== undefined ? { stockQuantity: patch.stockQuantity } : {}),
      ...(patch.lowStockThreshold !== undefined ? { lowStockThreshold: patch.lowStockThreshold } : {}),
      ...(patch.expiresAtIso !== undefined ? { expiresAt: patch.expiresAtIso ? new Date(patch.expiresAtIso) : null } : {}),
      ...(patch.promoStartsAtIso !== undefined ? { promoStartsAt } : {}),
      ...(patch.promoEndsAtIso !== undefined ? { promoEndsAt } : {}),
      ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl } : {}),
      ...(patch.galleryImageUrls !== undefined ? { galleryImageUrls: patch.galleryImageUrls } : {}),
      ...(patch.tag !== undefined ? { tag: patch.tag ? toProductTag(patch.tag) : null } : {}),
    };
    // Scoped by shopId too, so a product id from another shop can never be written.
    await this.db.product.updateMany({ where: { id: current.id, shopId: access.shopId }, data: data as Prisma.ProductUpdateManyMutationInput });
    return this.get(access, productId);
  }

  /** The "Date courte" banner's figures — see `merchantAntiGaspiSummarySchema`. */
  async antiGaspiSummary(access: ShopAccess, now = new Date()): Promise<MerchantAntiGaspiSummaryDto> {
    const filters = stockFilterWhere(this.db.product.fields, now);
    const shortDated = { AND: [{ shopId: access.shopId }, filters["date-courte"]] };
    const [shop, shortDatedCount, onShelf, onSaleCount, lastAlert] = await Promise.all([
      this.db.shop.findUniqueOrThrow({ where: { id: access.shopId }, select: { slug: true } }),
      this.db.product.count({ where: shortDated }),
      this.db.product.findMany({ where: { AND: [shortDated, { isActive: true, stockQuantity: { gt: 0 } }] }, select: { price: true, stockQuantity: true } }),
      // What customers can buy on sale (running and in stock): the flash alert's count.
      this.db.product.count({ where: { AND: [shortDated, displayablePromoWhere(this.db.product.fields, now)] } }),
      this.lastFlashAlert(access.shopId, now),
    ]);
    const followerCount = await this.db.favorite.count({ where: { kind: "STORE", itemId: shop.slug, user: { isActive: true, deletedAt: null } } });
    return {
      shortDatedCount,
      potentialRevenue: Math.round(onShelf.reduce((sum, row) => sum + row.price * row.stockQuantity, 0) * 100) / 100,
      onSaleCount,
      followerCount,
      lastAlertAtIso: lastAlert?.toISOString() ?? null,
      nextAlertAtIso: lastAlert ? new Date(lastAlert.getTime() + FLASH_ALERT_EVERY_MS).toISOString() : null,
    };
  }

  /**
   * "Diffuser à tous": an in-app "vente flash" notification to every
   * customer who saved the shop as a favorite — only with short-dated
   * products actually on sale, and at most once per 24 h per shop.
   */
  async sendFlashAlert(access: ShopAccess, now = new Date()): Promise<MerchantFlashAlertResponse> {
    const before = await this.antiGaspiSummary(access, now);
    if (before.nextAlertAtIso && new Date(before.nextAlertAtIso) > now) {
      throw AppError.conflict("FLASH_ALERT_TOO_SOON", "Vos clients ont déjà été alertés dans les dernières 24 h. Réessayez plus tard.");
    }
    if (before.onSaleCount === 0) {
      throw AppError.conflict("NOTHING_ON_SALE", "Aucun produit à date courte n'est en promotion : lancez d'abord une vente flash sur un produit.");
    }
    const shop = await this.db.shop.findUniqueOrThrow({ where: { id: access.shopId }, select: { id: true, slug: true, name: true } });
    const followers = await this.db.favorite.findMany({
      where: { kind: "STORE", itemId: shop.slug, user: { isActive: true, deletedAt: null } },
      select: { userId: true },
    });
    const endOfDay = parisInstant(shiftDate(parisDate(now).dateIso, 1), "00:00");
    const count = before.onSaleCount;
    await this.db.notification.createMany({
      data: followers.map(({ userId }) => ({
        id: createId(),
        userId,
        type: "flash-sale",
        createdAt: now,
        payload: {
          shopId: shop.id,
          title: `Anti-gaspi chez ${shop.name}`,
          description: `${count} produit${count > 1 ? "s" : ""} à consommer rapidement, à prix réduit aujourd'hui.`,
          storeName: shop.name,
          endsAtIso: endOfDay.toISOString(),
          href: `/main/epiceries/${shop.slug}/bons-plans`,
        },
      })),
    });
    // Browser push for followers who turned it on — never fails the alert.
    await this.push.notifyUsers(
      followers.map(({ userId }) => userId),
      {
        title: `Anti-gaspi chez ${shop.name}`,
        body: `${count} produit${count > 1 ? "s" : ""} à consommer rapidement, à prix réduit aujourd'hui.`,
        url: `/main/epiceries/${shop.slug}/bons-plans`,
        tag: `flash-${shop.id}`,
      }
    );
    return { notifiedCount: followers.length, summary: await this.antiGaspiSummary(access, now) };
  }

  /** When the shop last alerted its followers — read back from the notifications it sent. */
  private async lastFlashAlert(shopId: string, now: Date): Promise<Date | null> {
    const row = await this.db.notification.findFirst({
      where: { type: "flash-sale", createdAt: { gt: new Date(now.getTime() - FLASH_ALERT_EVERY_MS) }, payload: { path: ["shopId"], equals: shopId } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    return row?.createdAt ?? null;
  }

  async listAisles(access: ShopAccess): Promise<MerchantAisleDto[]> {
    const aisles = await this.db.shopCategory.findMany({
      where: { shopId: access.shopId, variant: { not: "DEALS" } },
      orderBy: { position: "asc" },
      select: { slug: true, label: true, _count: { select: { products: true } } },
    });
    return aisles.map(({ slug, label, _count }) => ({ slug, label, productCount: _count.products }));
  }

  /**
   * Removes the shop's listing only — the global sheet stays for the other
   * shops (and for this one to list again). Past order lines keep their
   * snapshot (`order_items.product_id` → NULL).
   */
  async remove(access: ShopAccess, productId: string): Promise<void> {
    const product = await this.findOwned(access.shopId, productId);
    const openLines = await this.db.orderItem.count({ where: { productId: product.id, order: { status: { in: [...OPEN_ORDER_STATUSES] } } } });
    if (openLines > 0) {
      throw AppError.conflict("PRODUCT_IN_OPEN_ORDER", "Ce produit fait partie d'une commande en cours : désactivez-le plutôt que de le supprimer.");
    }
    // A home page block leads to it (the foreign key restricts the delete): say so rather than failing with a database error.
    if ((await this.db.homePromo.count({ where: { productId: product.id } })) > 0) {
      throw AppError.conflict("PRODUCT_IN_HOME_PROMO", "Ce produit est mis en avant sur la page d'accueil de 42markets : désactivez-le plutôt que de le supprimer.");
    }
    await this.db.product.deleteMany({ where: { id: product.id, shopId: access.shopId } });
  }

  private async findOwned(shopId: string, productId: string): Promise<ProductWithCategory> {
    const row = await this.db.product.findFirst({ where: { id: productId, shopId }, include: STOCK_ITEM_INCLUDE });
    if (!row) throw AppError.notFound("PRODUCT_NOT_FOUND", "Produit introuvable.");
    return row;
  }

  private async allocatedByProduct(shopId: string, productIds: string[]): Promise<Map<string, number>> {
    if (productIds.length === 0) return new Map();
    const rows = await this.db.orderItem.groupBy({
      by: ["productId"],
      where: { productId: { in: productIds }, isAvailable: true, order: { shopId, status: { in: [...OPEN_ORDER_STATUSES] } } },
      _sum: { quantity: true },
    });
    return new Map(rows.flatMap((row) => (row.productId ? [[row.productId, row._sum.quantity ?? 0] as const] : [])));
  }
}

export function toStockItemDto(row: ProductWithCategory, allocatedQuantity: number, now: Date): MerchantStockItemDto {
  return {
    id: row.id,
    slug: row.slug,
    catalogProductId: row.catalogProductId,
    reference: row.catalogProduct?.reference ?? null,
    brand: row.catalogProduct?.brand ?? null,
    gtin: row.catalogProduct?.gtin ?? null,
    name: row.name,
    imageUrl: row.imageUrl,
    galleryImageUrls: row.galleryImageUrls,
    aisleSlug: row.category.slug,
    aisleLabel: row.category.label,
    origin: row.origin,
    description: row.description,
    sku: row.sku,
    packagingLabel: row.packagingLabel,
    price: row.price,
    priceCents: eurosToCents(row.price),
    compareAtPrice: row.compareAtPrice,
    tag: toTagDto(row.tag),
    isActive: row.isActive,
    stockQuantity: row.stockQuantity,
    stockUnit: row.stockUnit,
    lowStockThreshold: row.lowStockThreshold,
    allocatedQuantity,
    expiresAtIso: row.expiresAt?.toISOString() ?? null,
    promoStartsAtIso: row.promoStartsAt?.toISOString() ?? null,
    promoEndsAtIso: row.promoEndsAt?.toISOString() ?? null,
    createdAtIso: row.createdAt.toISOString(),
    status: getStockStatus(row),
    isPromo: isPromoRunning(row, now),
    isShortDated: isShortDated(row, now),
    isNew: isNewProduct(row, now),
  };
}

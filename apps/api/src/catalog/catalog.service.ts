import { Injectable } from "@nestjs/common";
import type { ProductDto, ProductSearchQuery, ProductsPageDto, ProductsQuery, PromotionFiguresDto, PromotionsByShopDto } from "@42markets/contracts";
import { Prisma } from "@42markets/db";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { expandSearchTerms, FUZZY_MIN_LENGTH, FUZZY_MIN_SIMILARITY } from "./search-terms.js";
import { DAY_MS, displayablePromoSql, displayablePromoWhere, NEW_PRODUCT_DAYS, promoWindowWhere, SHORT_DATED_DAYS, toProductDto } from "./product-rules.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";

const PRODUCT_INCLUDE = {
  category: { select: { slug: true, label: true } },
  shop: { select: { slug: true, name: true } },
} satisfies Prisma.ProductInclude;

/** Customers only ever see active products of ACTIVE shops. */
const VISIBLE: Prisma.ProductWhereInput = { isActive: true, shop: LISTED_SHOP };

/** Orders that count as a real sale for "populaires" / best-sellers. */
const SOLD_ORDER_STATUSES = ["PREPARING", "READY", "COMPLETED"] as const;

/** PUBLIC catalog reads (no session). */
@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  async listShopProducts(shopSlug: string, query: ProductsQuery): Promise<ProductsPageDto> {
    const shop = await this.assertActiveShop(shopSlug);
    const now = new Date();

    // The aisle alone: what the origin facet is computed on, so ticking an origin never hides the others.
    const scope: Prisma.ProductWhereInput = {
      ...VISIBLE,
      shop: { slug: shopSlug, ...LISTED_SHOP },
      ...(query.rayon ? { category: { slug: query.rayon } } : {}),
    };

    const price: Prisma.FloatFilter = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lt: query.maxPrice } : {}),
    };
    const and: Prisma.ProductWhereInput[] = [];
    if (query.filter === "promo") and.push(displayablePromoWhere(this.db.product.fields, now));
    if (query.filter === "promo" && query.promoKind === "flash") and.push({ promoEndsAt: { not: null, lte: new Date(now.getTime() + DAY_MS) } });
    if (query.filter === "promo" && query.promoKind === "anti-gaspi") and.push({ expiresAt: { not: null, lte: new Date(now.getTime() + SHORT_DATED_DAYS * DAY_MS) } });
    // Two columns of the same row: a Prisma field reference, so paging and the count stay in SQL.
    if (query.filter === "low-stock") and.push({ stockQuantity: { gt: 0, lte: this.db.product.fields.lowStockThreshold } });
    if (query.filter === "new") and.push({ createdAt: { gte: new Date(now.getTime() - NEW_PRODUCT_DAYS * DAY_MS) } });
    if (query.filter === "best") and.push({ orderItems: { some: { order: { status: { in: [...SOLD_ORDER_STATUSES] } } } } });
    if (query.q) and.push({ id: { in: [...(await this.matchingProducts(query.q, shop.id)).keys()] } });
    if (query.rayon && query.sous) and.push({ catalogProduct: { subcategory: query.sous } });
    if (query.inStock) and.push({ stockQuantity: { gt: 0 } });
    if (Object.keys(price).length > 0) and.push(this.effectivePriceIn(price, now));
    if (query.origins?.length) and.push({ origin: { in: query.origins } });
    const where: Prisma.ProductWhereInput = and.length > 0 ? { ...scope, AND: and } : scope;

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.filter === "low-stock"
        ? [{ stockQuantity: "asc" }, { name: "asc" }]
        : query.sort === "nouveautes" || query.filter === "new"
          ? [{ createdAt: "desc" }, { name: "asc" }]
          : [{ orderItems: { _count: "desc" } }, { name: "asc" }];

    const [rows, totalCount, origins] = await Promise.all([
      this.db.product.findMany({ where, include: PRODUCT_INCLUDE, orderBy, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.db.product.count({ where }),
      this.db.product.findMany({ where: { ...scope, origin: { not: null } }, select: { origin: true }, distinct: ["origin"], orderBy: { origin: "asc" } }),
    ]);
    return {
      products: rows.map((row) => toProductDto(row, now)),
      page: query.page,
      pageSize: query.pageSize,
      totalCount,
      origins: origins.flatMap((row) => (row.origin ? [row.origin] : [])),
    };
  }

  async getProduct(shopSlug: string, productSlug: string): Promise<{ product: ProductDto; similar: ProductDto[] }> {
    const now = new Date();
    const row = await this.db.product.findFirst({ where: { ...VISIBLE, slug: productSlug, shop: { slug: shopSlug, ...LISTED_SHOP } }, include: PRODUCT_INCLUDE });
    if (!row) throw AppError.notFound("PRODUCT_NOT_FOUND", "Produit introuvable.");

    const similar = await this.db.product.findMany({
      where: { ...VISIBLE, shopId: row.shopId, categoryId: row.categoryId, id: { not: row.id }, stockQuantity: { gt: 0 } },
      include: PRODUCT_INCLUDE,
      orderBy: [{ orderItems: { _count: "desc" } }, { name: "asc" }],
      take: 4,
    });
    return { product: toProductDto(row, now), similar: similar.map((entry) => toProductDto(entry, now)) };
  }

  /** Ranked by units actually ordered (refused orders don't count). */
  async getBestSellers(shopSlug: string, limit: number): Promise<Array<{ rank: number; product: ProductDto }>> {
    const shop = await this.assertActiveShop(shopSlug);
    const sales = await this.db.orderItem.groupBy({
      by: ["productId"],
      where: { productId: { not: null }, order: { shopId: shop.id, status: { in: [...SOLD_ORDER_STATUSES] } }, product: { isActive: true } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: limit,
    });
    const ids = sales.map((sale) => sale.productId).filter((id): id is string => id !== null);
    const rows = await this.db.product.findMany({ where: { id: { in: ids } }, include: PRODUCT_INCLUDE });
    const now = new Date();
    return ids.flatMap((id, index) => {
      const row = rows.find((candidate) => candidate.id === id);
      return row ? [{ rank: index + 1, product: toProductDto(row, now) }] : [];
    });
  }

  /**
   * The displayable promotions (running and in stock) of every listed shop, grouped by shop — the home
   * and /main/bons-plans used to call `listShopProducts(filter=promo)` once
   * per shop from the browser, which burnt the per-IP rate limit as the
   * network grew. A constant number of database round-trips whatever the
   * number of shops: one ranked SQL query (the `perShop` most ordered per
   * shop, with each shop's total and best discount), then the products with
   * their category and shop (Prisma: one query each, `IN` lists).
   */
  async listPromotionsByShop(perShop: number): Promise<PromotionsByShopDto> {
    const now = new Date();
    const ranked = await this.db.$queryRaw<Array<{ id: string; shop_slug: string; total: bigint; max_ratio: number }>>`
      WITH promo AS (
        SELECT p.id, p.shop_id, p.name, s.slug AS shop_slug, s.name AS shop_name,
               (SELECT COUNT(*) FROM order_items oi WHERE oi.product_id = p.id) AS sales,
               1 - p.price / p.compare_at_price AS ratio
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        WHERE ${this.listedPromoSql(now)}
      ), ranked AS (
        SELECT id, shop_slug, shop_name, shop_id,
               ROW_NUMBER() OVER (PARTITION BY shop_id ORDER BY sales DESC, name ASC, id ASC) AS rn,
               COUNT(*) OVER (PARTITION BY shop_id) AS total,
               MAX(ratio) OVER (PARTITION BY shop_id) AS max_ratio
        FROM promo
      )
      SELECT id, shop_slug, total, max_ratio FROM ranked
      WHERE rn <= ${perShop}
      ORDER BY shop_name ASC, shop_id ASC, rn ASC`;
    if (ranked.length === 0) return { shops: [] };

    const rows = await this.db.product.findMany({ where: { id: { in: ranked.map((row) => row.id) } }, include: PRODUCT_INCLUDE });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const shops: PromotionsByShopDto["shops"] = [];
    for (const row of ranked) {
      let entry = shops.at(-1);
      if (entry?.shopSlug !== row.shop_slug) {
        entry = { shopSlug: row.shop_slug, totalCount: Number(row.total), maxDiscountPercent: toPercent(row.max_ratio), products: [] };
        shops.push(entry);
      }
      const product = byId.get(row.id);
      if (product) entry.products.push(toProductDto(product, now));
    }
    return { shops };
  }

  /** The home's promo tiles: how many promotions are on sale now (running and in stock) and the best real discount — two numbers, no product payload. */
  async promotionFigures(shopSlugs: string[] | undefined): Promise<PromotionFiguresDto> {
    if (shopSlugs?.length === 0) return { promoCount: 0, maxDiscountPercent: 0 };
    const [row] = await this.db.$queryRaw<Array<{ promo_count: bigint; max_ratio: number | null }>>`
      SELECT COUNT(*) AS promo_count, MAX(1 - p.price / p.compare_at_price) AS max_ratio
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      WHERE ${this.listedPromoSql(new Date())}
        ${shopSlugs ? Prisma.sql`AND s.slug = ANY(${shopSlugs})` : Prisma.empty}`;
    return { promoCount: Number(row?.promo_count ?? 0), maxDiscountPercent: toPercent(row?.max_ratio ?? 0) };
  }

  /**
   * Cross-shop listing: text search, running promotions, recent arrivals or best sellers, optionally within some shops.
   * `perShop` (promotions only): best discounts first, at most that many per shop.
   */
  async search(query: ProductSearchQuery): Promise<ProductDto[]> {
    const now = new Date();
    const matches = query.q ? await this.matchingProducts(query.q) : null;
    const where: Prisma.ProductWhereInput = {
      ...VISIBLE,
      ...(query.ids ? { id: { in: query.ids } } : {}),
      ...(matches ? { id: { in: query.ids ? query.ids.filter((id) => matches.has(id)) : [...matches.keys()] } } : {}),
      ...(query.filter === "promo" ? displayablePromoWhere(this.db.product.fields, now) : {}),
      ...(query.filter === "new" ? { createdAt: { gte: new Date(now.getTime() - NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000) } } : {}),
      ...(query.filter === "best" ? { orderItems: { some: { order: { status: { in: [...SOLD_ORDER_STATUSES] } } } } } : {}),
      // Still within the listed shops (VISIBLE): the slugs only narrow, they never reveal a hidden shop.
      ...(query.shops ? { shop: { ...LISTED_SHOP, slug: { in: query.shops } } } : {}),
    };
    if (query.perShop !== undefined) return this.bestPromosPerShop(where, query.perShop, query.limit, now);
    const rows = await this.db.product.findMany({
      where,
      include: PRODUCT_INCLUDE,
      orderBy: query.filter === "new" ? [{ createdAt: "desc" }] : [{ orderItems: { _count: "desc" } }, { name: "asc" }],
      take: query.limit,
    });
    // Best text match first (name, then description, then close spelling); popularity breaks ties.
    const ranked = matches ? [...rows].sort((a, b) => (matches.get(b.id) ?? 0) - (matches.get(a.id) ?? 0)) : rows;
    return ranked.map((row) => toProductDto(row, now));
  }

  /**
   * The candidates of `where` (already the displayable-promotion rule), ranked by discount then sales, cut per shop
   * and to `limit`; only the kept products are then loaded in full. The candidates are small rows: one per
   * displayable promotion of the asked shops.
   */
  private async bestPromosPerShop(where: Prisma.ProductWhereInput, perShop: number, limit: number, now: Date): Promise<ProductDto[]> {
    const candidates = await this.db.product.findMany({
      where,
      select: { id: true, shopId: true, name: true, price: true, compareAtPrice: true, _count: { select: { orderItems: true } } },
    });
    const kept = pickBestPromos(
      candidates.map(({ _count, ...row }) => ({ ...row, sales: _count.orderItems })),
      perShop,
      limit
    );
    const rows = await this.db.product.findMany({ where: { id: { in: kept.map((row) => row.id) } }, include: PRODUCT_INCLUDE });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return kept.flatMap((row) => {
      const product = byId.get(row.id);
      return product ? [toProductDto(product, now)] : [];
    });
  }

  /**
   * Active products matching a customer's search → their match score:
   * 2 the name contains it, 1 the description does, else the closeness of
   * the spelling (pg_trgm). Accents and case never matter, and known other
   * names count ("okra" finds "gombo").
   */
  private async matchingProducts(query: string, shopId?: string): Promise<Map<string, number>> {
    const terms = expandSearchTerms(query);
    if (terms.length === 0) return new Map();
    const rows = await this.db.$queryRaw<Array<{ id: string; score: number }>>`
      SELECT id, score FROM (
        SELECT p.id, MAX(GREATEST(
          CASE WHEN strpos(unaccent(lower(p.name)), t) > 0 THEN 2 ELSE 0 END,
          CASE WHEN strpos(unaccent(lower(p.description)), t) > 0 THEN 1 ELSE 0 END,
          CASE WHEN length(t) >= ${FUZZY_MIN_LENGTH} THEN word_similarity(t, unaccent(lower(p.name))) ELSE 0 END
        ))::float8 AS score
        FROM products p CROSS JOIN unnest(${terms}::text[]) AS t
        WHERE p.is_active AND (${shopId ?? null}::text IS NULL OR p.shop_id = ${shopId ?? null})
        GROUP BY p.id
      ) matched
      WHERE score >= ${FUZZY_MIN_SIMILARITY}`;
    return new Map(rows.map((row) => [row.id, Number(row.score)]));
  }

  /**
   * `effectivePrice` (product-rules.ts) in a where clause: the stored `price`
   * unless a promotion's window has not started or is over, in which case the
   * regular `compareAtPrice` applies — so the filter matches the price shown.
   */
  private effectivePriceIn(range: Prisma.FloatFilter, now: Date): Prisma.ProductWhereInput {
    const priceField = this.db.product.fields.price;
    return {
      OR: [
        { price: range, OR: [{ compareAtPrice: null }, { compareAtPrice: { lte: priceField } }, promoWindowWhere(now)] },
        { AND: [{ compareAtPrice: { ...range, gt: priceField } }, { NOT: promoWindowWhere(now) }] },
      ],
    };
  }

  /** A displayable promotion (product-rules.ts) on an active product of a listed shop, in raw SQL (`p` = products, `s` = shops) — `VISIBLE` + the rule. */
  private listedPromoSql(now: Date): Prisma.Sql {
    return Prisma.sql`p.is_active AND s.status = 'ACTIVE' AND s.opened_at IS NOT NULL AND ${displayablePromoSql(now)}`;
  }

  private async assertActiveShop(slug: string) {
    const shop = await this.db.shop.findFirst({ where: { slug, ...LISTED_SHOP }, select: { id: true } });
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    return shop;
  }
}

export interface PromoCandidate {
  id: string;
  shopId: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  sales: number;
}

const discountRatio = ({ price, compareAtPrice }: PromoCandidate) => (compareAtPrice ? 1 - price / compareAtPrice : 0);

/** Biggest discount first, then most ordered, then name — the ranking of the home's "promos près de chez vous". */
const byDiscount = (a: PromoCandidate, b: PromoCandidate) =>
  discountRatio(b) - discountRatio(a) || b.sales - a.sales || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

/** The best `perShop` promotions of each shop, best first, at most `limit` overall. */
export function pickBestPromos(candidates: PromoCandidate[], perShop: number, limit: number): PromoCandidate[] {
  const taken = new Map<string, number>();
  return [...candidates]
    .sort(byDiscount)
    .filter((candidate) => {
      const count = taken.get(candidate.shopId) ?? 0;
      taken.set(candidate.shopId, count + 1);
      return count < perShop;
    })
    .slice(0, limit);
}

/** "1 - price / compareAtPrice" → the rounded percent the cards show (same rounding as the web's discount badge). */
function toPercent(ratio: number): number {
  return Math.round(ratio * 100);
}

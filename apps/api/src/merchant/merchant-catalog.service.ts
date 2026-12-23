import { Injectable } from "@nestjs/common";
import {
  catalogSearchTextOf,
  centsToEuros,
  eurosToCents,
  isValidGtin,
  looksLikeGtin,
  nextCursorOf,
  normalizeCatalogSearchText,
  normalizeGtin,
  CATALOG_AISLES,
  STANDARD_AISLES,
  type AddCatalogProductRequest,
  type CatalogListingResponse,
  type CatalogProductDto,
  type CatalogSearchQuery,
  type CatalogSearchResponse,
  type CreateCatalogProductRequest,
} from "@42markets/contracts";
import { Prisma, type CatalogProduct } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";
import { randomInt } from "node:crypto";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { slugify } from "../shops/shops.service.js";
import { MerchantStockService } from "./merchant-stock.service.js";
import type { ShopAccess } from "./shop-access.js";

type Tx = Prisma.TransactionClient;

/** A shop's own terms for a sheet: what it may set, nothing of the sheet itself. */
interface ListingTerms {
  priceCents: number;
  stockQuantity: number;
  isActive: boolean;
  sku: string | null;
  /** The shop's extra photos (only from "Ajouter un nouveau produit"; none when listing an existing sheet). */
  galleryImageUrls?: string[];
}

/** No 0/O, 1/I/L: a reference read aloud or copied by hand stays unambiguous. */
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function newReference(): string {
  let suffix = "";
  for (let index = 0; index < 8; index += 1) suffix += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
  return `42M-${suffix}`;
}

/** `%`, `_` and `\` typed by the grocer are matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

const AISLE_LABELS = new Map([...STANDARD_AISLES, ...CATALOG_AISLES].map((aisle) => [aisle.slug, aisle.label]));

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

const alreadyInShop = () =>
  AppError.conflict(
    "PRODUCT_ALREADY_IN_SHOP",
    "Ce produit est déjà dans votre catalogue : modifiez son prix ou son stock depuis vos Stocks."
  );

/**
 * The global catalog seen from a shop's back-office: search the shared
 * reference sheets, list one in the shop, or create a missing one. A shop
 * only ever writes its own listing (`products`); a sheet is written once,
 * when it's created, and never by a listing edit.
 */
@Injectable()
export class MerchantCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: MerchantStockService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /**
   * Every word must appear in the sheet's normalized search text (name,
   * brand, barcode, reference — trigram-indexed). Exact barcode/reference
   * first, then names starting with the query, then alphabetical.
   */
  async search(access: ShopAccess, query: CatalogSearchQuery): Promise<CatalogSearchResponse> {
    const normalized = normalizeCatalogSearchText(query.q);
    const barcode = looksLikeGtin(query.q) ? normalizeGtin(query.q) : null;
    const tokens = barcode ? [barcode] : normalized.split(" ").filter(Boolean);

    const conditions = [
      ...tokens.map((token) => Prisma.sql`search_text LIKE ${`%${escapeLike(token)}%`}`),
      ...(query.rayon ? [Prisma.sql`category_slug = ${query.rayon}`] : []),
    ];
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
    const exact = barcode ?? normalized.toUpperCase();

    const [rows, [{ count }]] = await Promise.all([
      this.db.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM catalog_products ${where}
        ORDER BY (gtin = ${exact} OR reference = ${exact}) DESC,
                 (search_text LIKE ${`${escapeLike(normalized)}%`}) DESC,
                 name ASC, id ASC
        LIMIT ${query.limit} OFFSET ${query.cursor}`,
      this.db.$queryRaw<Array<{ count: number }>>`SELECT count(*)::int AS count FROM catalog_products ${where}`,
    ]);

    const ids = rows.map((row) => row.id);
    const sheets = new Map((await this.db.catalogProduct.findMany({ where: { id: { in: ids } } })).map((sheet) => [sheet.id, sheet]));
    const listings = await this.listingsOf(access.shopId, ids);
    return {
      items: ids.flatMap((id) => {
        const sheet = sheets.get(id);
        return sheet ? [toCatalogProductDto(sheet, listings.get(id) ?? null)] : [];
      }),
      nextCursor: nextCursorOf(query.cursor, query.limit, count),
      totalCount: count,
    };
  }

  async get(access: ShopAccess, catalogProductId: string): Promise<CatalogProductDto> {
    const sheet = await this.findSheet(this.db, catalogProductId);
    const listings = await this.listingsOf(access.shopId, [sheet.id]);
    return toCatalogProductDto(sheet, listings.get(sheet.id) ?? null);
  }

  /** "Ajouter" on a search result: the shop's price/stock for an existing sheet. */
  async addFromCatalog(access: ShopAccess, input: AddCatalogProductRequest): Promise<CatalogListingResponse> {
    try {
      const { sheet, productId } = await this.db.$transaction(async (tx) => {
        const found = await this.findSheet(tx, input.catalogProductId);
        return {
          sheet: found,
          productId: await this.createListing(tx, access.shopId, found, {
            ...input,
            sku: null,
          }),
        };
      });
      return this.response(access, sheet, productId, false);
    } catch (error) {
      // Two clicks racing past the "already listed" check: the unique (shop, sheet) index decides.
      if (isUniqueViolation(error)) throw alreadyInShop();
      throw error;
    }
  }

  /**
   * "Produit introuvable ? Ajouter un nouveau produit": reuse the sheet if
   * it already exists (same barcode, or same name + brand + packaging when
   * the barcodes don't contradict), otherwise create it — then list it in
   * the shop, all in one transaction.
   */
  async createProduct(access: ShopAccess, input: CreateCatalogProductRequest): Promise<CatalogListingResponse> {
    const gtin = input.gtin ? normalizeGtin(input.gtin) : null;
    if (gtin && !isValidGtin(gtin)) {
      throw AppError.badRequest("INVALID_GTIN", "Code-barres invalide.", [
        {
          field: "gtin",
          message: "Code-barres invalide (8, 12, 13 ou 14 chiffres, clé de contrôle vérifiée).",
        },
      ]);
    }

    const attempt = () =>
      this.db.$transaction(async (tx) => {
        const existing = await this.findDuplicate(tx, { ...input, gtin });
        const reference = newReference();
        const sheet =
          existing ??
          (await tx.catalogProduct.create({
            data: {
              id: createId(),
              reference,
              gtin,
              name: input.name,
              brand: input.brand,
              categorySlug: input.categorySlug,
              subcategory: input.subcategory,
              description: input.description,
              imageUrl: input.imageUrl,
              packagingLabel: input.packagingLabel,
              stockUnit: input.stockUnit,
              origin: input.origin,
              searchText: catalogSearchTextOf({
                name: input.name,
                brand: input.brand,
                gtin,
                reference,
              }),
              createdByShopId: access.shopId,
            },
          }));
        const productId = await this.createListing(tx, access.shopId, sheet, input);
        return { sheet, productId, reused: existing !== null };
      });

    let result;
    try {
      result = await attempt();
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Another shop created the same barcode meanwhile (→ reuse it now), or this shop double-submitted (→ "already listed").
      try {
        result = await attempt();
      } catch (retryError) {
        if (isUniqueViolation(retryError)) throw alreadyInShop();
        throw retryError;
      }
    }
    return this.response(access, result.sheet, result.productId, result.reused);
  }

  private async findDuplicate(
    tx: Tx,
    input: {
      name: string;
      brand: string | null;
      packagingLabel: string;
      gtin: string | null;
    }
  ): Promise<CatalogProduct | null> {
    if (input.gtin) {
      const byBarcode = await tx.catalogProduct.findUnique({
        where: { gtin: input.gtin },
      });
      if (byBarcode) return byBarcode;
    }
    return tx.catalogProduct.findFirst({
      where: {
        name: { equals: input.name, mode: "insensitive" },
        packagingLabel: { equals: input.packagingLabel, mode: "insensitive" },
        brand: input.brand ? { equals: input.brand, mode: "insensitive" } : null,
        // A sheet with another barcode is another product, whatever its name.
        ...(input.gtin ? { gtin: null } : {}),
      },
      orderBy: { createdAt: "asc" },
    });
  }

  /** The shop's listing of `sheet`, its sheet fields copied (system-written), filed under the shop's aisle of the same slug. */
  private async createListing(tx: Tx, shopId: string, sheet: CatalogProduct, terms: ListingTerms): Promise<string> {
    if (
      await tx.product.findFirst({
        where: { shopId, catalogProductId: sheet.id },
        select: { id: true },
      })
    )
      throw alreadyInShop();
    const categoryId = await this.aisleFor(tx, shopId, sheet.categorySlug);

    const base = slugify(sheet.name) || "produit";
    const taken = new Set(
      (
        await tx.product.findMany({
          where: { shopId, slug: { startsWith: base } },
          select: { slug: true },
        })
      ).map((row) => row.slug)
    );
    let slug = base;
    for (let suffix = 2; taken.has(slug); suffix += 1) slug = `${base}-${suffix}`;

    const id = createId();
    await tx.product.create({
      data: {
        id,
        shopId,
        catalogProductId: sheet.id,
        categoryId,
        slug,
        name: sheet.name,
        description: sheet.description,
        packagingLabel: sheet.packagingLabel,
        imageUrl: sheet.imageUrl,
        origin: sheet.origin,
        stockUnit: sheet.stockUnit,
        price: centsToEuros(terms.priceCents),
        stockQuantity: terms.stockQuantity,
        isActive: terms.isActive,
        sku: terms.sku,
        galleryImageUrls: terms.galleryImageUrls ?? [],
      },
    });
    return id;
  }

  /** A shop starts with the standard aisles; a catalog aisle it doesn't have yet (or one an older shop lacks) is added on first use, never invented. */
  private async aisleFor(tx: Tx, shopId: string, slug: string): Promise<string> {
    const aisle = await tx.shopCategory.findUnique({
      where: { shopId_slug: { shopId, slug } },
      select: { id: true },
    });
    if (aisle) return aisle.id;
    const standard = CATALOG_AISLES.find((candidate) => candidate.slug === slug);
    if (!standard) throw AppError.badRequest("UNKNOWN_AISLE", "Rayon inconnu.", [{ field: "categorySlug", message: "Rayon inconnu." }]);
    const last = await tx.shopCategory.findFirst({
      where: { shopId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const created = await tx.shopCategory.create({
      data: {
        id: createId(),
        shopId,
        slug,
        label: standard.label,
        hint: standard.hint,
        promoSectionTitle: standard.promoSectionTitle ?? null,
        position: (last?.position ?? -1) + 1,
      },
    });
    return created.id;
  }

  private async findSheet(tx: Tx | typeof this.db, id: string): Promise<CatalogProduct> {
    const sheet = await tx.catalogProduct.findUnique({ where: { id } });
    if (!sheet) throw AppError.notFound("CATALOG_PRODUCT_NOT_FOUND", "Produit introuvable dans le catalogue.");
    return sheet;
  }

  private async listingsOf(shopId: string, catalogProductIds: string[]) {
    if (catalogProductIds.length === 0) return new Map<string, NonNullable<CatalogProductDto["inShop"]>>();
    const rows = await this.db.product.findMany({
      where: { shopId, catalogProductId: { in: catalogProductIds } },
      select: {
        id: true,
        catalogProductId: true,
        price: true,
        stockQuantity: true,
        isActive: true,
      },
    });
    return new Map(
      rows.flatMap((row) =>
        row.catalogProductId
          ? [
              [
                row.catalogProductId,
                {
                  productId: row.id,
                  priceCents: eurosToCents(row.price),
                  stockQuantity: row.stockQuantity,
                  isActive: row.isActive,
                },
              ] as const,
            ]
          : []
      )
    );
  }

  private async response(
    access: ShopAccess,
    sheet: CatalogProduct,
    productId: string,
    reusedExisting: boolean
  ): Promise<CatalogListingResponse> {
    const product = await this.stock.get(access, productId);
    return {
      product,
      catalogProduct: toCatalogProductDto(sheet, {
        productId,
        priceCents: product.priceCents,
        stockQuantity: product.stockQuantity,
        isActive: product.isActive,
      }),
      reusedExisting,
    };
  }
}

export function toCatalogProductDto(sheet: CatalogProduct, inShop: CatalogProductDto["inShop"]): CatalogProductDto {
  return {
    id: sheet.id,
    reference: sheet.reference,
    gtin: sheet.gtin,
    name: sheet.name,
    brand: sheet.brand,
    categorySlug: sheet.categorySlug,
    categoryLabel: AISLE_LABELS.get(sheet.categorySlug) ?? sheet.categorySlug,
    subcategory: sheet.subcategory,
    description: sheet.description,
    imageUrl: sheet.imageUrl,
    packagingLabel: sheet.packagingLabel,
    stockUnit: sheet.stockUnit,
    origin: sheet.origin,
    inShop,
  };
}

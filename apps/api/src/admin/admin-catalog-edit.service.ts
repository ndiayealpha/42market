import {
  catalogSearchTextOf,
  normalizeCatalogSubcategory,
  type DeleteAdminCatalogSheetResponse,
  type DeleteAdminListingResponse,
  type UpdateAdminCatalogSheetData,
  type UpdateAdminCatalogSheetResponse,
  type UpdateAdminListingRequest,
} from "@42markets/contracts";
import { Prisma } from "@42markets/db";
import { Injectable, Logger } from "@nestjs/common";

import { AppError } from "../common/app-error.js";
import { shopAisleId } from "../merchant/merchant-catalog.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

type Tx = Prisma.TransactionClient;

/**
 * The admin's corrections and deletions in the product base and in shops'
 * listings. Photos stay in storage: a sheet's photo is shared with listings
 * and kept by past order lines.
 */
@Injectable()
export class AdminCatalogEditService {
  private readonly logger = new Logger(AdminCatalogEditService.name);

  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  /**
   * Corrects a sheet. Listings hold a system copy of its name, packaging and
   * aisle: those still equal to the sheet's old value follow; a listing
   * renamed on its own keeps its name.
   */
  async updateSheet(adminId: string, id: string, input: UpdateAdminCatalogSheetData): Promise<UpdateAdminCatalogSheetResponse> {
    const result = await this.db.$transaction(async (tx) => {
      const sheet = await tx.catalogProduct.findUnique({ where: { id } });
      if (!sheet) throw sheetNotFound();

      const name = input.name ?? sheet.name;
      const brand = input.brand === undefined ? sheet.brand : input.brand;
      const categorySlug = input.categorySlug ?? sheet.categorySlug;
      const packagingLabel = input.packagingLabel ?? sheet.packagingLabel;
      const subcategory = nextSubcategory(sheet, categorySlug, input.subcategory);

      await tx.catalogProduct.update({
        where: { id },
        data: { name, brand, categorySlug, subcategory, packagingLabel, searchText: catalogSearchTextOf({ name, brand, gtin: sheet.gtin, reference: sheet.reference }) },
      });

      const listingsRenamed = name === sheet.name ? 0 : (await tx.product.updateMany({ where: { catalogProductId: id, name: sheet.name }, data: { name } })).count;
      const listingsRepackaged =
        packagingLabel === sheet.packagingLabel ? 0 : (await tx.product.updateMany({ where: { catalogProductId: id, packagingLabel: sheet.packagingLabel }, data: { packagingLabel } })).count;
      const listingsMoved = categorySlug === sheet.categorySlug ? 0 : await this.moveListings(tx, id, sheet.categorySlug, categorySlug);
      return { id, listingsRenamed, listingsRepackaged, listingsMoved };
    });
    this.logger.log(`Admin ${adminId} edited catalogue sheet ${id}`);
    return result;
  }

  /** Each listing still in the sheet's old aisle goes to the shop's aisle of the new one (added to the shop if it lacks it). */
  private async moveListings(tx: Tx, catalogProductId: string, from: string, to: string): Promise<number> {
    const listings = await tx.product.findMany({ where: { catalogProductId, category: { slug: from } }, select: { id: true, shopId: true } });
    for (const listing of listings) {
      await tx.product.update({ where: { id: listing.id }, data: { categoryId: await shopAisleId(tx, listing.shopId, to) } });
    }
    return listings.length;
  }

  async deleteSheet(adminId: string, id: string, withListings: boolean): Promise<DeleteAdminCatalogSheetResponse> {
    const result = await this.deleting(() =>
      this.db.$transaction(async (tx) => {
        const sheet = await tx.catalogProduct.findUnique({ where: { id }, select: { id: true } });
        if (!sheet) throw sheetNotFound();
        const listings = await tx.product.findMany({ where: { catalogProductId: id }, select: { id: true, shopId: true } });
        if (listings.length > 0 && !withListings) {
          const shops = new Set(listings.map((listing) => listing.shopId)).size;
          throw AppError.conflict("SHEET_LISTED", `Cette fiche est encore proposée par ${shops} boutique(s) (${listings.length} annonce(s)).`);
        }
        const ids = listings.map((listing) => listing.id);
        await this.assertNotPromoted(tx, ids);
        const detachedIngredients = ids.length > 0 ? await tx.recipeIngredient.count({ where: { productId: { in: ids } } }) : 0;
        const listingsDeleted = ids.length > 0 ? (await tx.product.deleteMany({ where: { id: { in: ids } } })).count : 0;
        await tx.catalogProduct.delete({ where: { id } });
        return { listingsDeleted, detachedIngredients };
      })
    );
    this.logger.log(`Admin ${adminId} deleted catalogue sheet ${id} and ${result.listingsDeleted} listing(s)`);
    return result;
  }

  /** Order lines keep their own snapshot; recipe ingredients become shopping-list lines (both SetNull). */
  async deleteListing(adminId: string, id: string): Promise<DeleteAdminListingResponse> {
    const result = await this.deleting(() =>
      this.db.$transaction(async (tx) => {
        const listing = await tx.product.findUnique({ where: { id }, select: { id: true } });
        if (!listing) throw listingNotFound();
        await this.assertNotPromoted(tx, [id]);
        const detachedIngredients = await tx.recipeIngredient.count({ where: { productId: id } });
        await tx.product.delete({ where: { id } });
        return { detachedIngredients };
      })
    );
    this.logger.log(`Admin ${adminId} deleted listing ${id}`);
    return result;
  }

  /** The listing's name only; its page address doesn't change. */
  async renameListing(adminId: string, id: string, input: UpdateAdminListingRequest): Promise<{ id: string; name: string }> {
    const { count } = await this.db.product.updateMany({ where: { id }, data: { name: input.name } });
    if (count === 0) throw listingNotFound();
    this.logger.log(`Admin ${adminId} renamed listing ${id}`);
    return { id, name: input.name };
  }

  /** A home page block restricts the delete (foreign key): name the blocks to change first. */
  private async assertNotPromoted(tx: Tx, productIds: string[]): Promise<void> {
    if (productIds.length === 0) return;
    const promos = await tx.homePromo.findMany({ where: { productId: { in: productIds } }, select: { position: true, content: true }, orderBy: { position: "asc" } });
    if (promos.length === 0) return;
    const names = promos.map((promo) => `« ${(promo.content as { title?: string } | null)?.title ?? "sans titre"} » (position ${promo.position + 1})`).join(", ");
    throw AppError.conflict("PRODUCT_IN_HOME_PROMO", `Suppression impossible : mis en avant sur la page d'accueil par le(s) bloc(s) ${names}. Changez leur destination ou supprimez-les d'abord.`);
  }

  /** Something started pointing at the product between the checks and the delete. */
  private async deleting<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
        throw AppError.conflict("PRODUCT_STILL_REFERENCED", "Le produit vient d'être référencé ailleurs : rechargez la page puis réessayez.");
      }
      throw error;
    }
  }
}

/**
 * The sheet's sub-aisle after an edit: one of the aisle's list, or the value
 * it already had (imported outside the list) as long as the aisle stays. On
 * an aisle change without a choice, kept only if the new aisle has it.
 */
export function nextSubcategory(current: { categorySlug: string; subcategory: string | null }, categorySlug: string, requested: string | null | undefined): string | null {
  const sameAisle = categorySlug === current.categorySlug;
  if (requested === undefined) {
    if (sameAisle) return current.subcategory;
    return current.subcategory ? normalizeCatalogSubcategory(categorySlug, current.subcategory) : null;
  }
  if (requested === null) return null;
  if (sameAisle && requested === current.subcategory) return requested;
  const canonical = normalizeCatalogSubcategory(categorySlug, requested);
  if (canonical) return canonical;
  throw AppError.badRequest("UNKNOWN_SUBCATEGORY", "Sous-catégorie inconnue pour ce rayon.", [{ field: "subcategory", message: "Sous-catégorie inconnue pour ce rayon." }]);
}

function sheetNotFound(): AppError {
  return AppError.notFound("CATALOG_PRODUCT_NOT_FOUND", "Fiche introuvable.");
}

function listingNotFound(): AppError {
  return AppError.notFound("PRODUCT_NOT_FOUND", "Annonce introuvable.");
}

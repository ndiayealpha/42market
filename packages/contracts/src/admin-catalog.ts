import { z } from "zod";

import { catalogCategorySlugSchema } from "./merchant.js";

/** Admin edits and deletions of the product base and of shops' listings. */

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères au plus.`)
    .nullable()
    .transform((value) => (value ? value : null));

const productName = z.string().trim().min(2, "Au moins 2 caractères.").max(120, "120 caractères au plus.");

export const updateAdminCatalogSheetSchema = z
  .object({
    name: productName.optional(),
    brand: nullableText(80).optional(),
    categorySlug: catalogCategorySlugSchema.optional(),
    /** Must belong to the aisle's list (CATALOG_SUBCATEGORIES), or be the sheet's current value. */
    subcategory: nullableText(80).optional(),
    packagingLabel: z.string().trim().min(1, "Indiquez le conditionnement.").max(80, "80 caractères au plus.").optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), { message: "Aucune modification." });
export type UpdateAdminCatalogSheetRequest = z.input<typeof updateAdminCatalogSheetSchema>;
export type UpdateAdminCatalogSheetData = z.output<typeof updateAdminCatalogSheetSchema>;

export const updateAdminListingSchema = z.object({ name: productName });
export type UpdateAdminListingRequest = z.infer<typeof updateAdminListingSchema>;

/** `?withListings=true`: the shops' listings of the sheet are deleted with it. */
export const deleteAdminCatalogSheetQuerySchema = z.object({
  withListings: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});
export type DeleteAdminCatalogSheetQuery = z.output<typeof deleteAdminCatalogSheetQuerySchema>;

export interface UpdateAdminCatalogSheetResponse {
  id: string;
  /** Listings that followed the sheet's new name / packaging / aisle. */
  listingsRenamed: number;
  listingsRepackaged: number;
  listingsMoved: number;
}

export interface DeleteAdminCatalogSheetResponse {
  listingsDeleted: number;
  /** Recipe ingredients left as shopping-list lines, without a product. */
  detachedIngredients: number;
}

export interface DeleteAdminListingResponse {
  detachedIngredients: number;
}

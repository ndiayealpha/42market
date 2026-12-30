import { Body, Controller, Delete, Param, Patch, Query, UseFilters, UseGuards } from "@nestjs/common";
import {
  deleteAdminCatalogSheetQuerySchema,
  type DeleteAdminCatalogSheetQuery,
  updateAdminCatalogSheetSchema,
  type UpdateAdminCatalogSheetData,
  updateAdminListingSchema,
  type UpdateAdminListingRequest,
} from "@42markets/contracts";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AdminCatalogEditService } from "./admin-catalog-edit.service.js";
import { AdminGuard } from "./admin.guard.js";

/** Catalogue moderation: corrections and deletions (team only). */
@Controller("api/v1/admin/catalog")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminCatalogController {
  constructor(private readonly catalog: AdminCatalogEditService) {}

  @Patch("sheets/:id")
  async updateSheet(@CurrentUser() admin: AccessTokenPayload, @Param("id") id: string, @Body(new ZodValidationPipe(updateAdminCatalogSheetSchema)) body: UpdateAdminCatalogSheetData) {
    return { success: true, message: "Fiche mise à jour.", data: await this.catalog.updateSheet(admin.sub, id, body) };
  }

  @Delete("sheets/:id")
  async deleteSheet(@CurrentUser() admin: AccessTokenPayload, @Param("id") id: string, @Query(new ZodValidationPipe(deleteAdminCatalogSheetQuerySchema)) query: DeleteAdminCatalogSheetQuery) {
    return { success: true, message: "Fiche supprimée.", data: await this.catalog.deleteSheet(admin.sub, id, query.withListings) };
  }

  @Patch("listings/:id")
  async renameListing(@CurrentUser() admin: AccessTokenPayload, @Param("id") id: string, @Body(new ZodValidationPipe(updateAdminListingSchema)) body: UpdateAdminListingRequest) {
    return { success: true, message: "Nom mis à jour.", data: await this.catalog.renameListing(admin.sub, id, body) };
  }

  @Delete("listings/:id")
  async deleteListing(@CurrentUser() admin: AccessTokenPayload, @Param("id") id: string) {
    return { success: true, message: "Annonce supprimée.", data: await this.catalog.deleteListing(admin.sub, id) };
  }
}

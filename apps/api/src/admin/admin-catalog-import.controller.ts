import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Res, UploadedFile, UseFilters, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  CATALOG_IMPORT_LIMITS,
  type CatalogImportFields,
  catalogImportFieldsSchema,
  IMAGE_UPLOAD_RULES,
  type UpdateCatalogSheetImageRequest,
  updateCatalogSheetImageSchema,
} from "@42markets/contracts";
import type { Response } from "express";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { fileInterceptor } from "../storage/uploads.controller.js";
import { type UploadedFileLike, UploadsService } from "../storage/uploads.service.js";
import { AdminGuard } from "./admin.guard.js";

// Same dynamic-import reason as app.module.ts (ts-jest + @nestjs/throttler's CJS dist).
const { Throttle } = await import("@nestjs/throttler");
import { AdminCatalogImportService } from "./admin-catalog-import.service.js";

/** The global product base, fed by the platform team: CSV / Excel import and photos (AdminGuard: 404 for anyone else). */
@Controller("api/v1/admin/catalog")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminCatalogImportController {
  constructor(
    private readonly importer: AdminCatalogImportService,
    private readonly uploads: UploadsService
  ) {}

  /** The CSV template to fill in (three example lines). */
  @Get("import/template.csv")
  template(@Res() response: Response) {
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="modele-import-catalogue.csv"');
    response.setHeader("Cache-Control", "private, no-store");
    response.send(this.importer.template());
  }

  /** The same template as an Excel workbook (column widths, styled header, category list, help sheet). */
  @Get("import/template.xlsx")
  templateXlsx(@Res() response: Response) {
    response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    response.setHeader("Content-Disposition", 'attachment; filename="modele-import-catalogue.xlsx"');
    response.setHeader("Cache-Control", "private, no-store");
    response.send(this.importer.templateXlsx());
  }

  /** Dry run (`dryRun=true`, the default): what would happen, nothing written. Then the real run. */
  @Post("import")
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(fileInterceptor(CATALOG_IMPORT_LIMITS.maxBytes))
  async import(
    @CurrentUser() admin: AccessTokenPayload,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body(new ZodValidationPipe(catalogImportFieldsSchema)) fields: CatalogImportFields
  ) {
    const report = await this.importer.import(file?.buffer, fields, admin.sub);
    return { success: true, message: report.dryRun ? "Analyse terminée." : "Import terminé.", data: report };
  }

  /**
   * One photo for the base (sent before the import, or to complete a sheet).
   * The import page sends an import's photos one by one, up to
   * `CATALOG_IMPORT_LIMITS.maxImages`: the global 100/min would stop it
   * halfway. Admins only, so a wider window is safe.
   */
  @Post("images")
  @Throttle({ default: { limit: CATALOG_IMPORT_LIMITS.maxImages + 100, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(fileInterceptor(IMAGE_UPLOAD_RULES.maxBytes))
  async image(@UploadedFile() file?: UploadedFileLike) {
    return { success: true, message: "Photo reçue.", data: await this.uploads.saveCatalogImage(file) };
  }

  /** Set or replace a sheet's photo (also given to the shops' listings of it that have none). */
  @Patch("sheets/:id/image")
  async sheetImage(@Param("id") id: string, @Body(new ZodValidationPipe(updateCatalogSheetImageSchema)) body: UpdateCatalogSheetImageRequest) {
    return { success: true, message: "Photo enregistrée.", data: await this.importer.setSheetImage(id, body.imageUrl) };
  }
}

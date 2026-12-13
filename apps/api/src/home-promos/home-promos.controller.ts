import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, UploadedFile, UseFilters, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  type CreateHomePromoRequest,
  createHomePromoRequestSchema,
  type HomePromoSettings,
  homePromoSettingsSchema,
  type HomePromoTargetSearchQuery,
  homePromoTargetSearchQuerySchema,
  IMAGE_UPLOAD_RULES,
  type ReorderHomePromosRequest,
  reorderHomePromosRequestSchema,
  type UpdateHomePromoRequest,
  updateHomePromoRequestSchema,
} from "@42markets/contracts";

import { AdminGuard } from "../admin/admin.guard.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { fileInterceptor } from "../storage/uploads.controller.js";
import { type UploadedFileLike, UploadsService } from "../storage/uploads.service.js";
import { HomePromosService } from "./home-promos.service.js";

/** PUBLIC — what the home page's "Offres en cours & Arrivages" rail shows right now. */
@Controller("api/v1/home-promos")
@UseFilters(AppExceptionFilter)
export class HomePromosController {
  constructor(private readonly promos: HomePromosService) {}

  @Get()
  async list() {
    return { success: true, message: "OK", data: await this.promos.publicView() };
  }
}

/** Platform team only (AdminGuard re-reads the role in the database). */
@Controller("api/v1/admin/home-promos")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminHomePromosController {
  constructor(
    private readonly promos: HomePromosService,
    private readonly uploads: UploadsService
  ) {}

  @Get()
  async list() {
    return { success: true, message: "OK", data: await this.promos.adminView() };
  }

  @Get("targets/shops")
  async searchShops(@Query(new ZodValidationPipe(homePromoTargetSearchQuerySchema)) query: HomePromoTargetSearchQuery) {
    return { success: true, message: "OK", data: { shops: await this.promos.searchShops(query) } };
  }

  @Get("targets/products")
  async searchProducts(@Query(new ZodValidationPipe(homePromoTargetSearchQuerySchema)) query: HomePromoTargetSearchQuery) {
    return { success: true, message: "OK", data: { products: await this.promos.searchProducts(query) } };
  }

  @Put("settings")
  async updateSettings(@Body(new ZodValidationPipe(homePromoSettingsSchema)) body: HomePromoSettings) {
    return { success: true, message: "Réglages enregistrés.", data: await this.promos.updateSettings(body) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createHomePromoRequestSchema)) body: CreateHomePromoRequest) {
    return { success: true, message: "Bloc créé.", data: await this.promos.create(body.template) };
  }

  @Put("order")
  async reorder(@Body(new ZodValidationPipe(reorderHomePromosRequestSchema)) body: ReorderHomePromosRequest) {
    return { success: true, message: "Ordre enregistré.", data: await this.promos.reorder(body.ids) };
  }

  @Post("images")
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(fileInterceptor(IMAGE_UPLOAD_RULES.maxBytes))
  async uploadImage(@UploadedFile() file?: UploadedFileLike) {
    return { success: true, message: "Image envoyée.", data: await this.uploads.saveHomePromoImage(file) };
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body(new ZodValidationPipe(updateHomePromoRequestSchema)) body: UpdateHomePromoRequest) {
    return { success: true, message: "Bloc enregistré.", data: await this.promos.update(id, body) };
  }

  @Post(":id/duplicate")
  @HttpCode(HttpStatus.CREATED)
  async duplicate(@Param("id") id: string) {
    return { success: true, message: "Bloc dupliqué.", data: await this.promos.duplicate(id) };
  }

  @Delete(":id")
  async remove(@Param("id") id: string) {
    await this.promos.remove(id);
    return { success: true, message: "Bloc supprimé.", data: {} };
  }
}

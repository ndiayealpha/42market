import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, UploadedFile, UseFilters, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  type CreateHomePromoRequest,
  createHomePromoRequestSchema,
  type HomePromoEventsRequest,
  homePromoEventsRequestSchema,
  type HomePromoProductSearchQuery,
  homePromoProductSearchQuerySchema,
  type HomePromoSettings,
  homePromoSettingsSchema,
  type HomePromoShopSearchQuery,
  homePromoShopSearchQuerySchema,
  type HomePromosQuery,
  homePromosQuerySchema,
  IMAGE_UPLOAD_RULES,
  type ReorderHomePromosRequest,
  reorderHomePromosRequestSchema,
  type UpdateHomePromoRequest,
  updateHomePromoRequestSchema,
} from "@42markets/contracts";

import { AdminGuard } from "../admin/admin.guard.js";
import { throttleLimit } from "../auth/auth.controller.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { fileInterceptor } from "../storage/uploads.controller.js";
import { type UploadedFileLike, UploadsService } from "../storage/uploads.service.js";
import { HomePromoStatsService } from "./home-promo-stats.service.js";
import { HomePromosService } from "./home-promos.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — what the home page's "Offres en cours & Arrivages" rail shows right now to a visitor at `lat`/`lng` (optional: without a position, national blocks only). */
@Controller("api/v1/home-promos")
@UseFilters(AppExceptionFilter)
export class HomePromosController {
  constructor(
    private readonly promos: HomePromosService,
    private readonly stats: HomePromoStatsService
  ) {}

  @Get()
  async list(@Query(new ZodValidationPipe(homePromosQuerySchema)) query: HomePromosQuery) {
    return { success: true, message: "OK", data: await this.promos.publicView(query) };
  }

  /** What a visitor's page saw and clicked (up to 20 events): daily counters per zone, nothing personal. */
  @Post("events")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(30), ttl: 60_000 } })
  async events(@Body(new ZodValidationPipe(homePromoEventsRequestSchema)) body: HomePromoEventsRequest) {
    await this.stats.record(body);
    return { success: true, message: "OK", data: {} };
  }
}

/** Platform team only (AdminGuard re-reads the role in the database). */
@Controller("api/v1/admin/home-promos")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminHomePromosController {
  constructor(
    private readonly promos: HomePromosService,
    private readonly stats: HomePromoStatsService,
    private readonly uploads: UploadsService
  ) {}

  @Get()
  async list() {
    return { success: true, message: "OK", data: await this.promos.adminView() };
  }

  /** Each block's impressions and clicks over the last 7 and 30 days. */
  @Get("stats")
  async statistics() {
    return { success: true, message: "OK", data: await this.stats.summary() };
  }

  @Get("targets/shops")
  async searchShops(@Query(new ZodValidationPipe(homePromoShopSearchQuerySchema)) query: HomePromoShopSearchQuery) {
    return { success: true, message: "OK", data: { shops: await this.promos.searchShops(query) } };
  }

  @Get("targets/products")
  async searchProducts(@Query(new ZodValidationPipe(homePromoProductSearchQuerySchema)) query: HomePromoProductSearchQuery) {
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

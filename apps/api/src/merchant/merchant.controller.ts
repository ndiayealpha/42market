import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UploadedFile, UseFilters, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  IMAGE_UPLOAD_RULES,
  type AddCatalogProductRequest,
  addCatalogProductSchema,
  type CatalogSearchQuery,
  catalogSearchQuerySchema,
  type CreateCatalogProductRequest,
  createCatalogProductSchema,
  merchantActivityQuerySchema,
  type MerchantOrderUnavailableItemsRequest,
  merchantOrderUnavailableItemsSchema,
  type MerchantPickupCheckRequest,
  merchantPickupCheckSchema,
  type MerchantOrdersQuery,
  type MerchantStockQuery,
  merchantStockQuerySchema,
  merchantOrdersQuerySchema,
  type UpdateMerchantOrderItemRequest,
  updateMerchantOrderItemSchema,
  type UpdateMerchantOrderRequest,
  updateMerchantOrderSchema,
  type UpdateMerchantProfileRequest,
  updateMerchantProfileSchema,
  type UpdateMerchantStockItemRequest,
  updateMerchantStockItemSchema,
} from "@42markets/contracts";

import { throttleLimit } from "../auth/auth.controller.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { PaymentsService } from "../payments/payments.service.js";
import { fileInterceptor } from "../storage/uploads.controller.js";
import { type UploadedFileLike, UploadsService } from "../storage/uploads.service.js";
import { MerchantCatalogService } from "./merchant-catalog.service.js";
import { MerchantDashboardService } from "./merchant-dashboard.service.js";
import { MerchantOrdersService } from "./merchant-orders.service.js";
import { MerchantProfileService } from "./merchant-profile.service.js";
import { MerchantStockService } from "./merchant-stock.service.js";
import { CurrentShop, hasShopPermission, RequireShopPermission, type ShopAccess, ShopAccessGuard } from "./shop-access.js";
import { ShopReadinessService } from "./shop-readiness.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/**
 * Where Stripe sends the merchant back. The refresh URL is a web route that
 * asks for a fresh onboarding link (an Account Link is single-use and expires).
 */
function payoutsUrls(): { refreshUrl: string; returnUrl: string } {
  const frontend = process.env.FRONTEND_URL ?? "http://localhost:3000";
  return { refreshUrl: `${frontend}/commercant/versements/stripe`, returnUrl: `${frontend}/commercant/paiements?stripe=retour` };
}

/** The signed-in user's own memberships — no shop id needed, so no ShopAccessGuard. */
@Controller("api/v1/me")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class MeController {
  constructor(private readonly profiles: MerchantProfileService) {}

  @Get("shops")
  async myShops(@CurrentUser() user: AccessTokenPayload) {
    const shops = await this.profiles.listMyShops(user.sub);
    return { success: true, message: "OK", data: { shops } };
  }
}

/**
 * The merchant back-office. Handlers only parse input and delegate: every
 * rule (membership, permissions, transitions, shop scoping) lives in
 * ShopAccessGuard and the services.
 */
@Controller("api/v1/merchant/shops/:shopId")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, ShopAccessGuard)
export class MerchantController {
  constructor(
    private readonly profiles: MerchantProfileService,
    private readonly stock: MerchantStockService,
    private readonly orders: MerchantOrdersService,
    private readonly uploads: UploadsService,
    private readonly dashboard: MerchantDashboardService,
    private readonly payments: PaymentsService,
    private readonly catalog: MerchantCatalogService,
    private readonly readiness: ShopReadinessService
  ) {}

  @Get("aisles")
  @RequireShopPermission("stock:read")
  async aisles(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: { aisles: await this.stock.listAisles(access) } };
  }

  // ── Photos ──
  /** A product, cover or gallery photo: returns the URL to put in the product / profile. */
  @Post("images")
  @RequireShopPermission("stock:write")
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(fileInterceptor(IMAGE_UPLOAD_RULES.maxBytes))
  async uploadImage(@CurrentShop() access: ShopAccess, @UploadedFile() file?: UploadedFileLike) {
    return { success: true, message: "Photo envoyée.", data: await this.uploads.saveShopImage(access.shopId, file) };
  }

  // ── Payouts (Stripe Connect) ──
  /** Where the shop stands with card payouts; readable by the whole team, managed by the owner. */
  @Get("payouts")
  @RequireShopPermission("profile:read")
  async payouts(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.payments.getShopPayouts(access.shopId, hasShopPermission(access.role, "payouts:manage")) };
  }

  /** Stripe-hosted onboarding (opens the shop's Stripe account on first use). URLs are built here, never taken from the client. */
  @Post("payouts/onboarding-link")
  @RequireShopPermission("payouts:manage")
  @HttpCode(HttpStatus.OK)
  async payoutsOnboardingLink(@CurrentShop() access: ShopAccess, @CurrentUser() user: AccessTokenPayload) {
    const url = await this.payments.createShopOnboardingLink(access.shopId, user.sub, payoutsUrls());
    return { success: true, message: "OK", data: { url } };
  }

  /** "Actualiser le statut": re-reads the shop's account from Stripe (the source of truth). */
  @Post("payouts/sync")
  @RequireShopPermission("profile:read")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async payoutsSync(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "Statut actualisé.", data: await this.payments.syncShopPayouts(access.shopId, hasShopPermission(access.role, "payouts:manage")) };
  }

  // ── Opening ("prête à recevoir des commandes") ──
  /** The checklist, and whether the shop is online / paused. */
  @Get("readiness")
  @RequireShopPermission("profile:read")
  async getReadiness(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.readiness.readiness(access.shopId) };
  }

  /** "Ouvrir ma boutique": refused (409 SHOP_NOT_READY) until every required item is done. */
  @Post("open")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("profile:write")
  async openShop(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "Votre boutique est en ligne.", data: await this.readiness.open(access.shopId) };
  }

  /** "Mettre en pause": still listed, no new orders. Orders already placed go on. */
  @Post("pause")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("profile:write")
  async pauseOrders(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "Les nouvelles commandes sont en pause.", data: await this.readiness.setPaused(access.shopId, true) };
  }

  @Post("resume")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("profile:write")
  async resumeOrders(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "Vous recevez de nouveau des commandes.", data: await this.readiness.setPaused(access.shopId, false) };
  }

  // ── Profile ──
  @Get("profile")
  @RequireShopPermission("profile:read")
  async getProfile(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.profiles.get(access) };
  }

  @Patch("profile")
  @RequireShopPermission("profile:write")
  async updateProfile(@CurrentShop() access: ShopAccess, @Body(new ZodValidationPipe(updateMerchantProfileSchema)) body: UpdateMerchantProfileRequest) {
    return { success: true, message: "Profil enregistré.", data: await this.profiles.update(access, body) };
  }

  // ── Stock ──
  @Get("products")
  @RequireShopPermission("stock:read")
  async listProducts(@CurrentShop() access: ShopAccess, @Query(new ZodValidationPipe(merchantStockQuerySchema)) query: MerchantStockQuery) {
    return { success: true, message: "OK", data: await this.stock.list(access, query) };
  }

  /** "Produit introuvable ?": the global sheet (reused when it already exists) + this shop's listing. */
  @Post("products")
  @RequireShopPermission("stock:write")
  @HttpCode(HttpStatus.CREATED)
  async createProduct(@CurrentShop() access: ShopAccess, @Body(new ZodValidationPipe(createCatalogProductSchema)) body: CreateCatalogProductRequest) {
    const data = await this.catalog.createProduct(access, body);
    return { success: true, message: data.reusedExisting ? "Produit déjà connu du catalogue : ajouté à votre épicerie." : "Produit créé.", data };
  }

  /** Lists an existing global sheet in the shop, at the shop's own price and stock. */
  @Post("products/from-catalog")
  @RequireShopPermission("stock:write")
  @HttpCode(HttpStatus.CREATED)
  async addFromCatalog(@CurrentShop() access: ShopAccess, @Body(new ZodValidationPipe(addCatalogProductSchema)) body: AddCatalogProductRequest) {
    return { success: true, message: "Produit ajouté au catalogue.", data: await this.catalog.addFromCatalog(access, body) };
  }

  // ── Global catalog (search before adding) ──
  @Get("catalog")
  @RequireShopPermission("stock:read")
  async searchCatalog(@CurrentShop() access: ShopAccess, @Query(new ZodValidationPipe(catalogSearchQuerySchema)) query: CatalogSearchQuery) {
    return { success: true, message: "OK", data: await this.catalog.search(access, query) };
  }

  @Get("catalog/:catalogProductId")
  @RequireShopPermission("stock:read")
  async getCatalogProduct(@CurrentShop() access: ShopAccess, @Param("catalogProductId") catalogProductId: string) {
    return { success: true, message: "OK", data: await this.catalog.get(access, catalogProductId) };
  }

  @Get("anti-gaspi")
  @RequireShopPermission("stock:read")
  async antiGaspi(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.stock.antiGaspiSummary(access) };
  }

  /** Notifies the shop's followers (in the app) about its short-dated products on sale — once per 24 h. */
  @Post("anti-gaspi/alert")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("stock:write")
  async sendFlashAlert(@CurrentShop() access: ShopAccess) {
    const data = await this.stock.sendFlashAlert(access);
    return { success: true, message: data.notifiedCount > 0 ? `${data.notifiedCount} client(s) alerté(s).` : "Aucun client ne suit encore votre épicerie.", data };
  }

  @Get("products/:productId")
  @RequireShopPermission("stock:read")
  async getProduct(@CurrentShop() access: ShopAccess, @Param("productId") productId: string) {
    return { success: true, message: "OK", data: await this.stock.get(access, productId) };
  }

  @Patch("products/:productId")
  @RequireShopPermission("stock:write")
  async updateProduct(
    @CurrentShop() access: ShopAccess,
    @Param("productId") productId: string,
    @Body(new ZodValidationPipe(updateMerchantStockItemSchema)) body: UpdateMerchantStockItemRequest
  ) {
    return { success: true, message: "Produit mis à jour.", data: await this.stock.update(access, productId, body) };
  }

  @Delete("products/:productId")
  @RequireShopPermission("stock:write")
  async deleteProduct(@CurrentShop() access: ShopAccess, @Param("productId") productId: string) {
    await this.stock.remove(access, productId);
    return { success: true, message: "Produit supprimé.", data: {} };
  }

  // ── Orders ──
  @Get("orders")
  @RequireShopPermission("orders:manage")
  async listOrders(@CurrentShop() access: ShopAccess, @Query(new ZodValidationPipe(merchantOrdersQuerySchema)) query: MerchantOrdersQuery) {
    return { success: true, message: "OK", data: await this.orders.list(access, query) };
  }

  /** New orders / customer cancellations since `since` — polled by the open back-office to alert the team. */
  @Get("activity")
  @RequireShopPermission("orders:manage")
  async activity(@CurrentShop() access: ShopAccess, @Query(new ZodValidationPipe(merchantActivityQuerySchema)) query: { since?: string }) {
    return { success: true, message: "OK", data: await this.orders.activity(access, query.since) };
  }

  /** "Envoyer une alerte test": a new-order push and e-mail to the member asking, so they can check this device rings. */
  @Post("alerts/test")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("orders:manage")
  @Throttle({ default: { limit: throttleLimit(3), ttl: 60_000 } })
  async testAlert(@CurrentShop() access: ShopAccess, @CurrentUser() user: AccessTokenPayload) {
    return { success: true, message: "Alerte test envoyée.", data: await this.orders.sendTestAlert(access, user.sub) };
  }

  /** Dashboard figures (order counts per chip, today's revenue, low-stock count). */
  @Get("stats")
  @RequireShopPermission("orders:manage")
  async stats(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.orders.stats(access) };
  }

  /** Dashboard "Top produits": best sellers over the last 7 days. */
  @Get("top-products")
  @RequireShopPermission("orders:manage")
  async topProducts(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.dashboard.topProducts(access) };
  }

  /** Declared before `orders/:orderId` routes; a code typed without an order is matched against the ready ones — throttled so codes can't be tried in bulk. */
  @Post("orders/pickup-check")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("orders:manage")
  @Throttle({ default: { limit: throttleLimit(20), ttl: 60_000 } })
  async checkPickup(@CurrentShop() access: ShopAccess, @Body(new ZodValidationPipe(merchantPickupCheckSchema)) body: MerchantPickupCheckRequest) {
    return { success: true, message: "Code reconnu.", data: await this.orders.checkPickup(access, body) };
  }

  @Get("orders/:orderId")
  @RequireShopPermission("orders:manage")
  async getOrder(@CurrentShop() access: ShopAccess, @Param("orderId") orderId: string) {
    return { success: true, message: "OK", data: await this.orders.get(access, orderId) };
  }

  @Patch("orders/:orderId")
  @RequireShopPermission("orders:manage")
  async updateOrder(
    @CurrentShop() access: ShopAccess,
    @Param("orderId") orderId: string,
    @Body(new ZodValidationPipe(updateMerchantOrderSchema)) body: UpdateMerchantOrderRequest
  ) {
    return { success: true, message: "Commande mise à jour.", data: await this.orders.update(access, orderId, body) };
  }

  @Post("orders/:orderId/unavailable-items")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("orders:manage")
  async markItemsUnavailable(
    @CurrentShop() access: ShopAccess,
    @Param("orderId") orderId: string,
    @Body(new ZodValidationPipe(merchantOrderUnavailableItemsSchema)) body: MerchantOrderUnavailableItemsRequest
  ) {
    return { success: true, message: "Client informé.", data: await this.orders.markItemsUnavailable(access, orderId, body.itemIds) };
  }

  @Post("orders/:orderId/packing-photo")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("orders:manage")
  @UseInterceptors(fileInterceptor(IMAGE_UPLOAD_RULES.maxBytes))
  async setPackingPhoto(@CurrentShop() access: ShopAccess, @Param("orderId") orderId: string, @UploadedFile() file?: UploadedFileLike) {
    return { success: true, message: "Photo du colis enregistrée.", data: await this.orders.setPackingPhoto(access, orderId, file) };
  }

  @Delete("orders/:orderId/packing-photo")
  @RequireShopPermission("orders:manage")
  async removePackingPhoto(@CurrentShop() access: ShopAccess, @Param("orderId") orderId: string) {
    return { success: true, message: "Photo retirée.", data: await this.orders.removePackingPhoto(access, orderId) };
  }

  @Patch("orders/:orderId/items/:itemId")
  @RequireShopPermission("orders:manage")
  async updateOrderItem(
    @CurrentShop() access: ShopAccess,
    @Param("orderId") orderId: string,
    @Param("itemId") itemId: string,
    @Body(new ZodValidationPipe(updateMerchantOrderItemSchema)) body: UpdateMerchantOrderItemRequest
  ) {
    return { success: true, message: "Article mis à jour.", data: await this.orders.updateItem(access, orderId, itemId, body) };
  }
}

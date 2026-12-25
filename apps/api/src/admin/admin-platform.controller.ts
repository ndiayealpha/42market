import { Body, Controller, Get, Param, Patch, Put, Query, Res, UseFilters, UseGuards } from "@nestjs/common";
import {
  type AdminCatalogQuery,
  type AssignShopZoneRequest,
  assignShopZoneSchema,
  adminCatalogQuerySchema,
  type AdminCatalogSheetsQuery,
  adminCatalogSheetsQuerySchema,
  adminFinancesQuerySchema,
  type AdminOrdersQuery,
  adminOrdersQuerySchema,
  type AdminShopsQuery,
  adminShopsQuerySchema,
  type AdminTransactionsQuery,
  adminTransactionsQuerySchema,
  type AdminUsersQuery,
  adminUsersQuerySchema,
  type UpdateAdminOrderIncidentRequest,
  updateAdminOrderIncidentSchema,
  type UpdateAdminShopServicesRequest,
  type UpdateAdminShopStatusRequest,
  updateAdminShopServicesSchema,
  updateAdminShopStatusSchema,
  type UpdateAdminUserRequest,
  type UpdateAdminUserRoleRequest,
  updateAdminUserRoleSchema,
  updateAdminUserSchema,
  type UpdatePlatformRulesRequest,
  updatePlatformRulesSchema,
  type UpdateSiteAccessRequest,
  updateSiteAccessSchema,
} from "@42markets/contracts";
import type { Response } from "express";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AdminGuard } from "./admin.guard.js";
import { AdminPlatformService } from "./admin-platform.service.js";

/**
 * Platform supervision (overview, shops, orders, accounts, catalogue,
 * finances, settings). Team only: AdminGuard re-reads the role in the
 * database and answers 404 to anyone else.
 */
@Controller("api/v1/admin")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminPlatformController {
  constructor(private readonly platform: AdminPlatformService) {}

  @Get("overview")
  async overview() {
    return { success: true, message: "OK", data: await this.platform.overview() };
  }

  @Get("shops")
  async shops(@Query(new ZodValidationPipe(adminShopsQuerySchema)) query: AdminShopsQuery) {
    return { success: true, message: "OK", data: await this.platform.listShops(query) };
  }

  @Patch("shops/:id/status")
  async shopStatus(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string, @Body(new ZodValidationPipe(updateAdminShopStatusSchema)) body: UpdateAdminShopStatusRequest) {
    const shop = await this.platform.setShopStatus(user.sub, id, body);
    return { success: true, message: body.status === "SUSPENDED" ? "Épicerie suspendue." : "Épicerie remise en ligne.", data: shop };
  }

  @Put("shops/:id/services")
  async shopServices(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string, @Body(new ZodValidationPipe(updateAdminShopServicesSchema)) body: UpdateAdminShopServicesRequest) {
    return { success: true, message: "Services mis à jour.", data: await this.platform.setShopServices(user.sub, id, body) };
  }

  @Patch("shops/:id/zone")
  async shopZone(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string, @Body(new ZodValidationPipe(assignShopZoneSchema)) body: AssignShopZoneRequest) {
    return { success: true, message: "Zone de l'épicerie mise à jour.", data: await this.platform.setShopZone(user.sub, id, body.zoneId) };
  }

  @Get("orders")
  async orders(@Query(new ZodValidationPipe(adminOrdersQuerySchema)) query: AdminOrdersQuery) {
    return { success: true, message: "OK", data: await this.platform.listOrders(query) };
  }

  /** The current filter + search as CSV (customer e-mails included: team only, never cached). */
  @Get("orders.csv")
  async ordersCsv(@Query(new ZodValidationPipe(adminOrdersQuerySchema)) query: AdminOrdersQuery, @Res() response: Response) {
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="commandes.csv"');
    response.setHeader("Cache-Control", "private, no-store");
    // BOM: Excel reads the accents as UTF-8.
    response.send(`\uFEFF${await this.platform.ordersCsv(query)}`);
  }

  @Get("orders/:id")
  async order(@Param("id") id: string) {
    return { success: true, message: "OK", data: await this.platform.orderDetail(id) };
  }

  @Put("orders/:id/incident")
  async updateOrderIncident(
    @CurrentUser() admin: AccessTokenPayload,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateAdminOrderIncidentSchema)) body: UpdateAdminOrderIncidentRequest,
  ) {
    const order = await this.platform.setIncidentResolved(admin.sub, id, body.resolved);
    return { success: true, message: body.resolved ? "Incident marqué comme traité." : "Incident rouvert.", data: order };
  }

  @Get("users")
  async users(@Query(new ZodValidationPipe(adminUsersQuerySchema)) query: AdminUsersQuery) {
    return { success: true, message: "OK", data: await this.platform.listUsers(query) };
  }

  @Get("users/:id")
  async user(@Param("id") id: string) {
    return { success: true, message: "OK", data: await this.platform.userDetail(id) };
  }

  @Patch("users/:id")
  async updateUser(@CurrentUser() admin: AccessTokenPayload, @Param("id") id: string, @Body(new ZodValidationPipe(updateAdminUserSchema)) body: UpdateAdminUserRequest) {
    const user = await this.platform.setUserActive(admin.sub, id, body.isActive);
    return { success: true, message: body.isActive ? "Compte réactivé." : "Compte désactivé.", data: user };
  }

  @Put("users/:id/role")
  async updateUserRole(
    @CurrentUser() admin: AccessTokenPayload,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateAdminUserRoleSchema)) body: UpdateAdminUserRoleRequest,
  ) {
    const user = await this.platform.setUserAdmin(admin.sub, id, body.isAdmin);
    return { success: true, message: body.isAdmin ? "Compte nommé administrateur." : "Rôle administrateur retiré.", data: user };
  }

  @Get("catalog")
  async catalog(@Query(new ZodValidationPipe(adminCatalogQuerySchema)) query: AdminCatalogQuery) {
    return { success: true, message: "OK", data: await this.platform.listCatalog(query) };
  }

  @Get("catalog/sheets")
  async catalogSheets(@Query(new ZodValidationPipe(adminCatalogSheetsQuerySchema)) query: AdminCatalogSheetsQuery) {
    return { success: true, message: "OK", data: await this.platform.listCatalogSheets(query) };
  }

  @Get("finances")
  async finances(@Query(new ZodValidationPipe(adminFinancesQuerySchema)) query: { period: "7" | "30" | "90" }) {
    return { success: true, message: "OK", data: await this.platform.finances(Number(query.period)) };
  }

  @Get("finances/transactions")
  async transactions(@Query(new ZodValidationPipe(adminTransactionsQuerySchema)) query: AdminTransactionsQuery) {
    return { success: true, message: "OK", data: await this.platform.transactions(query) };
  }

  @Get("platform")
  async platformSettings() {
    return { success: true, message: "OK", data: await this.platform.platform() };
  }

  /** "Accès restreint" on/off: while on, only signed-in admins reach the site. */
  @Put("platform/access")
  async updateAccess(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(updateSiteAccessSchema)) body: UpdateSiteAccessRequest) {
    const data = await this.platform.setSiteAccess(body.restricted, user.sub);
    return { success: true, message: body.restricted ? "Accès restreint activé." : "Le site est de nouveau ouvert à tous.", data };
  }

  /** Every order rule at once (the form sends the whole set). Applies to new orders only. */
  @Put("platform/rules")
  async updateRules(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(updatePlatformRulesSchema)) body: UpdatePlatformRulesRequest) {
    return { success: true, message: "Règles enregistrées. Elles s'appliquent aux nouvelles commandes.", data: await this.platform.updateRules(body, user.sub) };
  }
}

import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, UseFilters, UseGuards } from "@nestjs/common";
import { type CreateAdminZoneRequest, createAdminZoneSchema, type UpdateAdminZoneRequest, updateAdminZoneSchema } from "@42markets/contracts";

import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ZonesService } from "../zones/zones.service.js";
import { AdminGuard } from "./admin.guard.js";

/** Launch zones. Team only; no delete (shops reference them) — a zone is deactivated instead. */
@Controller("api/v1/admin/zones")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminZonesController {
  constructor(private readonly zones: ZonesService) {}

  @Get()
  async list() {
    return { success: true, message: "OK", data: { zones: await this.zones.list() } };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createAdminZoneSchema)) body: CreateAdminZoneRequest) {
    return { success: true, message: "Zone créée.", data: await this.zones.create(body) };
  }

  @Patch(":id")
  async update(@Param("id") id: string, @Body(new ZodValidationPipe(updateAdminZoneSchema)) body: UpdateAdminZoneRequest) {
    return { success: true, message: "Zone mise à jour.", data: await this.zones.update(id, body) };
  }
}

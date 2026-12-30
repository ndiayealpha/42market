import { Controller, Delete, Get, Logger, Param, Res, UseFilters, UseGuards } from "@nestjs/common";
import type { Response } from "express";

import { AccountDeletionService } from "../account/account-deletion.service.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { parisDate } from "../common/paris-time.js";
import { AdminExportService } from "./admin-export.service.js";
import { AdminGuard } from "./admin.guard.js";

/** The team's actions on the data itself: erase an account (RGPD), export the database (AdminGuard: 404 for anyone else). */
@Controller("api/v1/admin")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminDataController {
  private readonly logger = new Logger(AdminDataController.name);

  constructor(
    private readonly deletion: AccountDeletionService,
    private readonly exporter: AdminExportService
  ) {}

  @Delete("users/:id")
  async deleteUser(@CurrentUser() admin: AccessTokenPayload, @Param("id") id: string) {
    await this.deletion.eraseAccount(id, { actor: { type: "ADMIN", adminId: admin.sub } });
    return { success: true, message: "Compte supprimé.", data: { id } };
  }

  /** Personal data inside: team only, never cached. */
  @Get("export.xlsx")
  async export(@CurrentUser() admin: AccessTokenPayload, @Res() response: Response) {
    const workbook = await this.exporter.workbook();
    this.logger.log(`Admin ${admin.sub} exported the database`);
    response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    response.setHeader("Content-Disposition", `attachment; filename="42markets-export-${parisDate(new Date()).dateIso}.xlsx"`);
    response.setHeader("Cache-Control", "private, no-store");
    response.send(workbook);
  }
}

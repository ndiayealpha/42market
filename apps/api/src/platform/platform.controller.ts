import { Controller, Get, Res, UseFilters } from "@nestjs/common";
import type { Response } from "express";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { PlatformRulesService } from "./platform-rules.service.js";
import { SiteAccessService } from "./site-access.service.js";

/** PUBLIC — the order rules in force, so apps/web builds the same pickup slots and shows the same promises. */
@Controller("api/v1/platform")
@UseFilters(AppExceptionFilter)
export class PlatformController {
  constructor(
    private readonly rules: PlatformRulesService,
    private readonly access: SiteAccessService,
  ) {}

  @Get("rules")
  async getRules() {
    return { success: true, message: "OK", data: await this.rules.get() };
  }

  /** Whether the site is restricted to the platform team (apps/web's proxy gate). Never cached. */
  @Get("access")
  async getAccess(@Res({ passthrough: true }) response: Response) {
    response.setHeader("Cache-Control", "no-store");
    const { restricted } = await this.access.snapshot();
    return { success: true, message: "OK", data: { restricted } };
  }
}

import { Controller, Get, UseFilters } from "@nestjs/common";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { PlatformRulesService } from "./platform-rules.service.js";

/** PUBLIC — the order rules in force, so apps/web builds the same pickup slots and shows the same promises. */
@Controller("api/v1/platform")
@UseFilters(AppExceptionFilter)
export class PlatformController {
  constructor(private readonly rules: PlatformRulesService) {}

  @Get("rules")
  async getRules() {
    return { success: true, message: "OK", data: await this.rules.get() };
  }
}

import { Controller, Get, Query, UseFilters } from "@nestjs/common";
import { geoSearchQuerySchema } from "@42markets/contracts";

import { GeocodingService } from "../admin/geocoding.service.js";
import { throttleLimit } from "../auth/auth.controller.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — the location picker's place search (commune, postal code, address). */
@Controller("api/v1/geo")
@UseFilters(AppExceptionFilter)
export class GeoController {
  constructor(private readonly geocoding: GeocodingService) {}

  @Get("search")
  @Throttle({ default: { limit: throttleLimit(30), ttl: 60_000 } })
  async search(@Query(new ZodValidationPipe(geoSearchQuerySchema)) query: { q: string }) {
    return { success: true, message: "OK", data: { places: await this.geocoding.searchPlaces(query.q) } };
  }
}

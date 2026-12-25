import { Controller, Get, Query, UseFilters } from "@nestjs/common";
import { type GeoZoneQuery, geoZoneQuerySchema } from "@42markets/contracts";

import { throttleLimit } from "../auth/auth.controller.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ZonesService } from "./zones.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — which launch zone a place belongs to (null outside every zone). */
@Controller("api/v1/geo")
@UseFilters(AppExceptionFilter)
export class ZonesController {
  constructor(private readonly zones: ZonesService) {}

  @Get("zone")
  @Throttle({ default: { limit: throttleLimit(60), ttl: 60_000 } })
  async zone(@Query(new ZodValidationPipe(geoZoneQuerySchema)) query: GeoZoneQuery) {
    const zone = await this.zones.findZoneForPoint(query.lat, query.lng);
    return { success: true, message: "OK", data: { zone: zone ? { slug: zone.slug, name: zone.name } : null } };
  }
}

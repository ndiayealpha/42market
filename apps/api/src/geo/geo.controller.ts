import { Controller, Get, Query, Req, UseFilters } from "@nestjs/common";
import type { Request } from "express";
import { type CommunesQuery, communesQuerySchema, geoSearchQuerySchema } from "@42markets/contracts";

import { GeocodingService } from "../admin/geocoding.service.js";
import { throttleLimit } from "../auth/auth.controller.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CommunesService } from "./communes.service.js";
import { IpLocationService } from "./ip-location.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — the location picker's place search (commune, postal code, address) and the forms' town ↔ postal code lookup. */
@Controller("api/v1/geo")
@UseFilters(AppExceptionFilter)
export class GeoController {
  constructor(
    private readonly geocoding: GeocodingService,
    private readonly communes: CommunesService,
    private readonly ipLocation: IpLocationService
  ) {}

  /** The header's starting place on a first visit: the visitor's town guessed from their IP (read from `X-Forwarded-For` behind the web server, see TRUST_PROXY). */
  @Get("approximate")
  @Throttle({ default: { limit: throttleLimit(30), ttl: 60_000 } })
  async approximate(@Req() request: Request) {
    return { success: true, message: "OK", data: { place: await this.ipLocation.locate(request.ip) } };
  }

  @Get("search")
  @Throttle({ default: { limit: throttleLimit(30), ttl: 60_000 } })
  async search(@Query(new ZodValidationPipe(geoSearchQuerySchema)) query: { q: string }) {
    return { success: true, message: "OK", data: { places: await this.geocoding.searchPlaces(query.q) } };
  }

  @Get("communes")
  @Throttle({ default: { limit: throttleLimit(60), ttl: 60_000 } })
  async searchCommunes(@Query(new ZodValidationPipe(communesQuerySchema)) query: CommunesQuery) {
    const communes = await this.communes.search(query);
    return { success: true, message: "OK", data: { communes: communes ?? [], available: communes !== null } };
  }
}

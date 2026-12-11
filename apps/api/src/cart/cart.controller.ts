import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Put, UseFilters, UseGuards } from "@nestjs/common";
import { type ReplaceCartRequest, replaceCartRequestSchema } from "@42markets/contracts";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { CartService } from "./cart.service.js";

@Controller("api/v1/cart")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  async get(@CurrentUser() user: AccessTokenPayload) {
    const data = await this.cart.get(user.sub);
    return { success: true, message: "OK", data };
  }

  @Put()
  async replace(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(replaceCartRequestSchema)) body: ReplaceCartRequest
  ) {
    const data = await this.cart.replace(user.sub, body);
    return { success: true, message: "Panier enregistré.", data };
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async clear(@CurrentUser() user: AccessTokenPayload) {
    await this.cart.clear(user.sub);
    return { success: true, message: "Panier vidé.", data: {} };
  }
}

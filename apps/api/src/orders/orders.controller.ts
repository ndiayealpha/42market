import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import { paginationQuerySchema, type PlaceOrderRequest, placeOrderRequestSchema } from "@42markets/contracts";
import type { z } from "zod";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { OrderLifecycleService } from "./order-lifecycle.js";
import { OrdersService } from "./orders.service.js";

const historyQuerySchema = paginationQuerySchema(10);

@Controller("api/v1/orders")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly lifecycle: OrderLifecycleService
  ) {}

  @Post()
  async placeOrder(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(placeOrderRequestSchema)) body: PlaceOrderRequest) {
    const data = await this.orders.placeOrder(user.sub, body);
    return { success: true, message: "Commande créée.", data };
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  async history(@CurrentUser() user: AccessTokenPayload, @Query(new ZodValidationPipe(historyQuerySchema)) query: z.infer<typeof historyQuerySchema>) {
    const data = await this.orders.getHistory(user.sub, query);
    return { success: true, message: "OK", data };
  }

  @Get("active")
  async active(@CurrentUser() user: AccessTokenPayload) {
    const data = await this.orders.getActive(user.sub);
    return { success: true, message: "OK", data };
  }

  @Get(":id")
  async detail(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string) {
    const data = await this.orders.getById(user.sub, id);
    return { success: true, message: "OK", data };
  }

  /** Card payment not finished: the still-open Stripe page (409 PAYMENT_SESSION_CLOSED otherwise). */
  @Post(":id/payment/resume")
  @HttpCode(HttpStatus.OK)
  async resumePayment(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string) {
    const checkoutUrl = await this.orders.resumePayment(user.sub, id);
    return { success: true, message: "OK", data: { checkoutUrl } };
  }

  /** Back from the payment page: the order, confirmed if Stripe says it's paid (no-op otherwise). */
  @Post(":id/payment/sync")
  @HttpCode(HttpStatus.OK)
  async syncPayment(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string) {
    const data = await this.orders.syncPayment(user.sub, id);
    return { success: true, message: "OK", data };
  }

  /** Only while the shop hasn't started preparing it (409 ORDER_NOT_CANCELLABLE otherwise); the units go back on the shelf. */
  @Post(":id/cancel")
  @HttpCode(HttpStatus.OK)
  async cancel(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string) {
    await this.lifecycle.cancelByCustomer(user.sub, id);
    const data = await this.orders.getById(user.sub, id);
    return { success: true, message: "Commande annulée.", data };
  }
}

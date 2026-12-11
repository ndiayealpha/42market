import { Controller, Get, Headers, HttpCode, HttpStatus, Post, Query, type RawBodyRequest, Req, UseFilters } from "@nestjs/common";
import type { PaymentConfigResponse } from "@42markets/contracts";
import type { Request } from "express";

import { AppError } from "../common/app-error.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { InvalidWebhookSignatureError, PaymentGateway } from "./payment-gateway.js";
import { PaymentsService } from "./payments.service.js";

// Same dynamic-import reason as app.module.ts (ts-jest + @nestjs/throttler's CJS dist).
const { SkipThrottle } = await import("@nestjs/throttler");

@Controller("api/v1/payments")
@UseFilters(AppExceptionFilter)
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly gateway: PaymentGateway
  ) {}

  /**
   * Public: whether the card option can be offered (false = shown greyed out).
   * With `?shop=<slug>`, also requires that shop to be able to receive the
   * money (Stripe Connect onboarding complete).
   */
  @Get("config")
  async config(@Query("shop") shopSlug?: string): Promise<{ success: true; message: string; data: PaymentConfigResponse }> {
    const cardPaymentEnabled = typeof shopSlug === "string" && shopSlug.length > 0 ? await this.payments.isCardPaymentEnabledForShop(shopSlug) : this.payments.isCardPaymentEnabled();
    return { success: true, message: "OK", data: { cardPaymentEnabled } };
  }

  /**
   * Stripe → API. Authenticated by its signature over the raw body (not by
   * a session); not throttled — Stripe retries and bursts legitimately.
   */
  @Post("stripe/webhook")
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  async stripeWebhook(@Req() request: RawBodyRequest<Request>, @Headers("stripe-signature") signature: string | undefined) {
    if (!this.gateway.isEnabled()) throw AppError.notFound("PAYMENTS_DISABLED", "Paiement par carte non configuré.");
    if (!request.rawBody || !signature) throw AppError.badRequest("INVALID_SIGNATURE", "Signature Stripe manquante.");
    let event;
    try {
      event = this.gateway.constructWebhookEvent(request.rawBody, signature);
    } catch (error) {
      if (error instanceof InvalidWebhookSignatureError) throw AppError.badRequest("INVALID_SIGNATURE", "Signature Stripe invalide.");
      throw error;
    }
    await this.payments.handleWebhookEvent(event);
    return { success: true, message: "OK", data: { received: true } };
  }
}

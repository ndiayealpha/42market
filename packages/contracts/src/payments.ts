import { z } from "zod";

/**
 * Card payments (Stripe Checkout): the card is AUTHORIZED when the customer
 * orders and only CAPTURED at pickup, for what was actually handed over
 * (articles the shop marked missing are never charged). Off — every client
 * shows the card option greyed out — until the API has Stripe keys.
 */
export const paymentStatusSchema = z.enum(["NONE", "PENDING", "AUTHORIZED", "CAPTURED", "CANCELLED", "FAILED"]);
export type PaymentStatusDto = z.infer<typeof paymentStatusSchema>;

/** A card hold lasts about 7 days: a card-paid pickup must start within this many days. */
export const ONLINE_PAYMENT_MAX_DAYS_AHEAD = 6;

/** How long the customer has to complete the Stripe page (Stripe's minimum is 30 min). */
export const CHECKOUT_SESSION_TTL_MINUTES = 30;

/** `GET /payments/config` (public). */
export const paymentConfigResponseSchema = z.object({ cardPaymentEnabled: z.boolean() });
export type PaymentConfigResponse = z.infer<typeof paymentConfigResponseSchema>;

/** `POST /orders/:id/payment/resume` — the still-open Stripe page of an order awaiting payment. */
export const resumePaymentResponseSchema = z.object({ checkoutUrl: z.string() });
export type ResumePaymentResponse = z.infer<typeof resumePaymentResponseSchema>;

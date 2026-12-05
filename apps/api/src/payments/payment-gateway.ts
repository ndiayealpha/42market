import { Injectable, Logger } from "@nestjs/common";
import Stripe from "stripe";

export interface CheckoutSessionInput {
  orderId: string;
  reference: string;
  storeName: string;
  amountCents: number;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
}

/**
 * A Stripe webhook event, reduced to what the app acts on. Anything else is
 * `{ kind: "ignored" }` (acknowledged, not processed).
 */
export type PaymentWebhookEvent =
  | { id: string; kind: "checkout-completed"; sessionId: string; orderId: string | null; paymentIntentId: string | null }
  | { id: string; kind: "checkout-expired"; sessionId: string; orderId: string | null }
  | { id: string; kind: "checkout-failed"; sessionId: string; orderId: string | null }
  | { id: string; kind: "hold-cancelled"; paymentIntentId: string }
  | { id: string; kind: "ignored"; type: string };

/** Raised by `constructWebhookEvent` when the payload isn't a genuine Stripe delivery. */
export class InvalidWebhookSignatureError extends Error {}

/**
 * The card-payment provider, behind an interface so the app (and its tests)
 * never talk to Stripe directly. Card authorization at checkout, capture of
 * the real amount at pickup, cancellation of the hold otherwise.
 */
export abstract class PaymentGateway {
  /** False while no provider keys are configured: card payment is off everywhere. */
  abstract isEnabled(): boolean;
  /** A hosted payment page; the card is only AUTHORIZED (manual capture). */
  abstract createCheckoutSession(input: CheckoutSessionInput): Promise<{ id: string; url: string }>;
  /** The page's URL while the customer can still pay on it, else null. */
  abstract getOpenCheckoutUrl(sessionId: string): Promise<string | null>;
  /** Closes a page nobody paid on (best effort). */
  abstract expireCheckoutSession(sessionId: string): Promise<void>;
  /** Whether the card behind this payment is authorized and capturable. */
  abstract isAuthorized(paymentIntentId: string): Promise<boolean>;
  /** Charges `amountCents` (≤ the authorized amount); the rest of the hold is released. */
  abstract capture(paymentIntentId: string, amountCents: number): Promise<void>;
  /** Releases the whole hold — nothing is charged. */
  abstract cancel(paymentIntentId: string): Promise<void>;
  /** Verifies the signature (throws InvalidWebhookSignatureError) and reduces the event. */
  abstract constructWebhookEvent(rawBody: Buffer, signature: string): PaymentWebhookEvent;
}

/** Signature check + reduction, shared by the real gateway and the tests' fake (offline: no Stripe call). */
export function parseStripeWebhook(rawBody: Buffer, signature: string, secret: string): PaymentWebhookEvent {
  let event: Stripe.Event;
  try {
    event = Stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch (error) {
    throw new InvalidWebhookSignatureError((error as Error).message);
  }
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      return { id: event.id, kind: "checkout-completed", sessionId: session.id, orderId: session.metadata?.orderId ?? null, paymentIntentId: idOf(session.payment_intent) };
    }
    case "checkout.session.expired": {
      const session = event.data.object;
      return { id: event.id, kind: "checkout-expired", sessionId: session.id, orderId: session.metadata?.orderId ?? null };
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object;
      return { id: event.id, kind: "checkout-failed", sessionId: session.id, orderId: session.metadata?.orderId ?? null };
    }
    case "payment_intent.canceled":
      return { id: event.id, kind: "hold-cancelled", paymentIntentId: event.data.object.id };
    default:
      return { id: event.id, kind: "ignored", type: event.type };
  }
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/**
 * Stripe Checkout. Enabled only when STRIPE_SECRET_KEY is set (and the
 * webhook secret, without which no payment could ever be confirmed).
 */
@Injectable()
export class StripePaymentGateway extends PaymentGateway {
  private readonly logger = new Logger(StripePaymentGateway.name);
  private readonly secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  private readonly webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  private client?: Stripe;

  isEnabled(): boolean {
    return this.secretKey.length > 0 && this.webhookSecret.length > 0;
  }

  private get stripe(): Stripe {
    if (!this.isEnabled()) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).");
    this.client ??= new Stripe(this.secretKey);
    return this.client;
  }

  async createCheckoutSession(input: CheckoutSessionInput): Promise<{ id: string; url: string }> {
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: input.customerEmail,
        client_reference_id: input.orderId,
        metadata: { orderId: input.orderId },
        expires_at: Math.floor(input.expiresAt.getTime() / 1000),
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "eur",
              unit_amount: input.amountCents,
              product_data: {
                name: `Commande ${input.reference} — ${input.storeName}`,
                description: "Montant maximum. Seuls les articles remis au retrait sont débités.",
              },
            },
          },
        ],
        payment_intent_data: { capture_method: "manual", metadata: { orderId: input.orderId }, description: `Commande ${input.reference}` },
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        locale: "fr",
      },
      // One session per order, whatever the retries.
      { idempotencyKey: `checkout-${input.orderId}` }
    );
    if (!session.url) throw new Error("Stripe returned a session without URL.");
    return { id: session.id, url: session.url };
  }

  async getOpenCheckoutUrl(sessionId: string): Promise<string | null> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);
    return session.status === "open" ? session.url : null;
  }

  async expireCheckoutSession(sessionId: string): Promise<void> {
    try {
      await this.stripe.checkout.sessions.expire(sessionId);
    } catch (error) {
      // Already completed/expired: nothing to close.
      this.logger.warn(`Checkout session ${sessionId} not expired: ${(error as Error).message}`);
    }
  }

  async isAuthorized(paymentIntentId: string): Promise<boolean> {
    const intent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
    return intent.status === "requires_capture";
  }

  async capture(paymentIntentId: string, amountCents: number): Promise<void> {
    await this.stripe.paymentIntents.capture(paymentIntentId, { amount_to_capture: amountCents }, { idempotencyKey: `capture-${paymentIntentId}` });
  }

  async cancel(paymentIntentId: string): Promise<void> {
    await this.stripe.paymentIntents.cancel(paymentIntentId, {}, { idempotencyKey: `cancel-${paymentIntentId}` });
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): PaymentWebhookEvent {
    if (!this.webhookSecret) throw new InvalidWebhookSignatureError("No webhook secret configured.");
    return parseStripeWebhook(rawBody, signature, this.webhookSecret);
  }
}

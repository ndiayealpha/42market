import { Injectable, Logger } from "@nestjs/common";
import type { StripeCapabilityStatus } from "@42markets/contracts";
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
  /** The shop's Stripe Connect account the payment is made on (direct charge). */
  accountId: string;
}

/** A shop to open a Stripe Connect account for. */
export interface ConnectedAccountInput {
  shopId: string;
  shopName: string;
  contactEmail: string;
}

/**
 * What Stripe says about a connected account — read fresh, never stored
 * beyond requirement KEYS (no personal values). The app's business status
 * is derived from it (`deriveStripeAccountStatus`).
 */
export interface ConnectedAccountSnapshot {
  /** The merchant submitted the onboarding form at least once. */
  detailsSubmitted: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  capabilities: { cardPayments: StripeCapabilityStatus; transfers: StripeCapabilityStatus };
  requirements: { currentlyDue: string[]; pastDue: string[]; pendingVerification: string[]; eventuallyDue: string[] };
  /** Stripe's `requirements.disabled_reason` (e.g. "requirements.past_due", "rejected.fraud"). */
  disabledReason: string | null;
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
  /** A connected account changed (requirements, capabilities…): re-read it from Stripe. */
  | { id: string; kind: "account-updated"; accountId: string }
  | { id: string; kind: "ignored"; type: string };

/** Raised by `constructWebhookEvent` when the payload isn't a genuine Stripe delivery. */
export class InvalidWebhookSignatureError extends Error {}

/**
 * The card-payment provider, behind an interface so the app (and its tests)
 * never talk to Stripe directly. Card authorization at checkout, capture of
 * the real amount at pickup, cancellation of the hold otherwise. Every
 * payment call names the Stripe account the payment lives on: the shop's
 * connected account (direct charge), or null for the platform's own account
 * (orders paid before Connect).
 */
export abstract class PaymentGateway {
  /** False while no provider keys are configured: card payment is off everywhere. */
  abstract isEnabled(): boolean;
  /** A hosted payment page on the shop's account; the card is only AUTHORIZED (manual capture). */
  abstract createCheckoutSession(input: CheckoutSessionInput): Promise<{ id: string; url: string }>;
  /** The page's URL while the customer can still pay on it, else null. */
  abstract getOpenCheckoutUrl(sessionId: string, accountId: string | null): Promise<string | null>;
  /**
   * The payment made on this page, once the customer completed it (else null) —
   * read from Stripe, so the return from the page never has to be trusted.
   */
  abstract getCompletedCheckoutPayment(sessionId: string, accountId: string | null): Promise<string | null>;
  /** Closes a page nobody paid on (best effort). */
  abstract expireCheckoutSession(sessionId: string, accountId: string | null): Promise<void>;
  /** Whether the card behind this payment is authorized and capturable. */
  abstract isAuthorized(paymentIntentId: string, accountId: string | null): Promise<boolean>;
  /**
   * Charges `amountCents` (≤ the authorized amount); the rest of the hold is
   * released. `applicationFeeCents` is the platform's commission, taken from
   * a payment made on a shop's account (null: platform payment, no fee).
   */
  abstract capture(paymentIntentId: string, accountId: string | null, amountCents: number, applicationFeeCents: number | null): Promise<void>;
  /** Releases the whole hold — nothing is charged. */
  abstract cancel(paymentIntentId: string, accountId: string | null): Promise<void>;
  /** Opens the shop's Stripe Connect account. Idempotent per shop. Returns its id. */
  abstract createConnectedAccount(input: ConnectedAccountInput): Promise<string>;
  /** Stripe-hosted onboarding (or its continuation) for that account — single-use, short-lived URL. */
  abstract createOnboardingLink(accountId: string, urls: { refreshUrl: string; returnUrl: string }): Promise<string>;
  /** Reads the account's current state from Stripe. */
  abstract getConnectedAccount(accountId: string): Promise<ConnectedAccountSnapshot>;
  /** Verifies the signature (throws InvalidWebhookSignatureError) and reduces the event. */
  abstract constructWebhookEvent(rawBody: Buffer, signature: string): PaymentWebhookEvent;
}

/**
 * Signature check + reduction, shared by the real gateway and the tests'
 * fake (offline: no Stripe call). Several secrets: the platform endpoint's
 * and the Connect endpoint's (events from connected accounts — direct
 * charges and `account.updated` — are signed by the latter).
 */
export function parseStripeWebhook(rawBody: Buffer, signature: string, secrets: readonly string[]): PaymentWebhookEvent {
  let event: Stripe.Event | null = null;
  let lastError: unknown = new Error("No webhook secret configured.");
  for (const secret of secrets) {
    try {
      event = Stripe.webhooks.constructEvent(rawBody, signature, secret);
      break;
    } catch (error) {
      lastError = error;
    }
  }
  if (!event) throw new InvalidWebhookSignatureError((lastError as Error).message);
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
    case "account.updated":
      return { id: event.id, kind: "account-updated", accountId: event.data.object.id };
    case "capability.updated":
      return { id: event.id, kind: "account-updated", accountId: idOf(event.data.object.account) ?? event.account ?? "" };
    default:
      return { id: event.id, kind: "ignored", type: event.type };
  }
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function capabilityStatus(value: string | undefined): StripeCapabilityStatus {
  return value === "active" || value === "inactive" || value === "pending" ? value : "unrequested";
}

/** Stripe's v1 view of an account → the snapshot (v1 endpoints read v2-created accounts too). */
export function toConnectedAccountSnapshot(account: Stripe.Account): ConnectedAccountSnapshot {
  const requirements = account.requirements;
  return {
    detailsSubmitted: account.details_submitted ?? false,
    chargesEnabled: account.charges_enabled ?? false,
    payoutsEnabled: account.payouts_enabled ?? false,
    capabilities: { cardPayments: capabilityStatus(account.capabilities?.card_payments), transfers: capabilityStatus(account.capabilities?.transfers) },
    requirements: {
      currentlyDue: requirements?.currently_due ?? [],
      pastDue: requirements?.past_due ?? [],
      pendingVerification: requirements?.pending_verification ?? [],
      eventuallyDue: requirements?.eventually_due ?? [],
    },
    disabledReason: requirements?.disabled_reason ?? null,
  };
}

/**
 * Stripe Checkout. Enabled only when STRIPE_SECRET_KEY is set (and the
 * webhook secret, without which no payment could ever be confirmed).
 */
@Injectable()
export class StripePaymentGateway extends PaymentGateway {
  private readonly logger = new Logger(StripePaymentGateway.name);
  private readonly secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  /** Only used to create account tokens (required for FR platforms; must be a LIVE key in live mode). */
  private readonly publishableKey = process.env.STRIPE_PUBLISHABLE_KEY?.trim() ?? "";
  private readonly webhookSecrets = [process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "", process.env.STRIPE_CONNECT_WEBHOOK_SECRET?.trim() ?? ""].filter(Boolean);
  private client?: Stripe;
  private publicClient?: Stripe;

  isEnabled(): boolean {
    return this.secretKey.length > 0 && this.webhookSecrets.length > 0;
  }

  private get stripe(): Stripe {
    if (!this.isEnabled()) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET).");
    this.client ??= new Stripe(this.secretKey);
    return this.client;
  }

  /** Request options for a call on a connected account (Stripe-Account header), or the platform. */
  private on(accountId: string | null, idempotencyKey?: string): Stripe.RequestOptions {
    return { ...(accountId ? { stripeAccount: accountId } : {}), ...(idempotencyKey ? { idempotencyKey } : {}) };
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
        // Direct charge on the shop's account (merchant of record). The
        // platform's commission is set at capture, on the amount really charged.
        payment_intent_data: { capture_method: "manual", metadata: { orderId: input.orderId }, description: `Commande ${input.reference}` },
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        locale: "fr",
      },
      // One session per order, whatever the retries.
      this.on(input.accountId, `checkout-${input.orderId}`)
    );
    if (!session.url) throw new Error("Stripe returned a session without URL.");
    return { id: session.id, url: session.url };
  }

  async getOpenCheckoutUrl(sessionId: string, accountId: string | null): Promise<string | null> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId, {}, this.on(accountId));
    return session.status === "open" ? session.url : null;
  }

  async getCompletedCheckoutPayment(sessionId: string, accountId: string | null): Promise<string | null> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId, {}, this.on(accountId));
    return session.status === "complete" ? idOf(session.payment_intent) : null;
  }

  async expireCheckoutSession(sessionId: string, accountId: string | null): Promise<void> {
    try {
      await this.stripe.checkout.sessions.expire(sessionId, {}, this.on(accountId));
    } catch (error) {
      // Already completed/expired: nothing to close.
      this.logger.warn(`Checkout session ${sessionId} not expired: ${(error as Error).message}`);
    }
  }

  async isAuthorized(paymentIntentId: string, accountId: string | null): Promise<boolean> {
    const intent = await this.stripe.paymentIntents.retrieve(paymentIntentId, {}, this.on(accountId));
    return intent.status === "requires_capture";
  }

  async capture(paymentIntentId: string, accountId: string | null, amountCents: number, applicationFeeCents: number | null): Promise<void> {
    await this.stripe.paymentIntents.capture(
      paymentIntentId,
      { amount_to_capture: amountCents, ...(accountId && applicationFeeCents !== null ? { application_fee_amount: applicationFeeCents } : {}) },
      this.on(accountId, `capture-${paymentIntentId}`)
    );
  }

  async cancel(paymentIntentId: string, accountId: string | null): Promise<void> {
    await this.stripe.paymentIntents.cancel(paymentIntentId, {}, this.on(accountId, `cancel-${paymentIntentId}`));
  }

  /**
   * Accounts v2, merchant configuration (the shop sells; the platform takes
   * an application fee): full Stripe Dashboard, Stripe collects its fees from
   * the shop and owns negative-balance risk ("managed risk" — platform-owned
   * losses aren't available to this platform). FR platforms may only pass
   * identity information through an account token, created with the
   * publishable key; it carries only the shop name and contact e-mail —
   * everything else is collected by Stripe's hosted onboarding.
   */
  async createConnectedAccount(input: ConnectedAccountInput): Promise<string> {
    if (!this.publishableKey) throw new Error("STRIPE_PUBLISHABLE_KEY is required to open connected accounts (account tokens).");
    this.publicClient ??= new Stripe(this.publishableKey);
    const token = await this.publicClient.v2.core.accountTokens.create({ display_name: input.shopName, contact_email: input.contactEmail });
    const account = await this.stripe.v2.core.accounts.create(
      {
        account_token: token.id,
        identity: { country: "fr" },
        dashboard: "full",
        defaults: { currency: "eur", locales: ["fr-FR"], responsibilities: { fees_collector: "stripe", losses_collector: "stripe" } },
        configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
        metadata: { shopId: input.shopId },
      },
      // One account per shop, even if the button is clicked twice.
      { idempotencyKey: `connect-account-${input.shopId}` }
    );
    return account.id;
  }

  async createOnboardingLink(accountId: string, urls: { refreshUrl: string; returnUrl: string }): Promise<string> {
    const link = await this.stripe.v2.core.accountLinks.create({
      account: accountId,
      use_case: {
        type: "account_onboarding",
        // Collect what will eventually be needed too, so the account isn't paused again later.
        account_onboarding: { collection_options: { fields: "eventually_due" }, refresh_url: urls.refreshUrl, return_url: urls.returnUrl },
      },
    });
    return link.url;
  }

  async getConnectedAccount(accountId: string): Promise<ConnectedAccountSnapshot> {
    return toConnectedAccountSnapshot(await this.stripe.accounts.retrieve(accountId));
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): PaymentWebhookEvent {
    if (this.webhookSecrets.length === 0) throw new InvalidWebhookSignatureError("No webhook secret configured.");
    return parseStripeWebhook(rawBody, signature, this.webhookSecrets);
  }
}

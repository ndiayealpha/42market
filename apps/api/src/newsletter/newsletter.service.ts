import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { AdminNewsletterResponse, NewsletterSubscribeRequest } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { MailerService } from "../auth/mailer.service.js";
import { AppError } from "../common/app-error.js";
import { csvCell } from "../common/csv.js";
import { PrismaService } from "../prisma/prisma.service.js";

const CONFIRM_TTL_MS = 7 * 86_400_000;
/** Never confirmed after this long: deleted (data minimisation). */
const UNCONFIRMED_KEPT_MS = 30 * 86_400_000;
/** A second submission this soon doesn't send another e-mail. */
const RESEND_AFTER_MS = 2 * 60_000;
/** The admin screen lists the most recent ones; the CSV export has them all. */
const ADMIN_LIST_LIMIT = 200;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export const newsletterPaths = {
  confirm: (token: string) => `/main/newsletter/confirmer?token=${encodeURIComponent(token)}`,
  unsubscribe: (token: string) => `/main/newsletter/desinscription?token=${encodeURIComponent(token)}`,
};

/**
 * Footer "Newsletter Bons Plans", without an account. Double opt-in, like
 * the waitlist: an address counts only once its e-mail link was clicked.
 * Answers never reveal whether an address is already on the list.
 */
@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async subscribe(input: NewsletterSubscribeRequest, now = new Date()): Promise<void> {
    const email = input.email.trim().toLowerCase();
    await this.db.newsletterSubscriber.deleteMany({ where: { confirmedAt: null, createdAt: { lt: new Date(now.getTime() - UNCONFIRMED_KEPT_MS) } } });

    const existing = await this.db.newsletterSubscriber.findUnique({ where: { email } });
    // Already confirmed and subscribed: nothing to confirm again, no e-mail.
    if (existing?.confirmedAt && !existing.unsubscribedAt) return;
    if (existing && !existing.confirmedAt && now.getTime() - existing.updatedAt.getTime() < RESEND_AFTER_MS) return;

    const token = newToken();
    const pending = {
      source: input.source ?? "footer",
      consentedAt: now,
      confirmedAt: null,
      unsubscribedAt: null,
      confirmTokenHash: hash(token),
      confirmTokenExpiresAt: new Date(now.getTime() + CONFIRM_TTL_MS),
    };
    const subscriber = existing
      ? await this.db.newsletterSubscriber.update({ where: { id: existing.id }, data: pending })
      : await this.db.newsletterSubscriber.create({ data: { id: createId(), email, unsubscribeToken: newToken(), ...pending } });

    await this.mailer.sendNewsletterConfirmation(subscriber.email, {
      confirmPath: newsletterPaths.confirm(token),
      unsubscribePath: newsletterPaths.unsubscribe(subscriber.unsubscribeToken),
    });
  }

  async confirm(token: string, now = new Date()): Promise<{ unsubscribeToken: string }> {
    const subscriber = await this.db.newsletterSubscriber.findUnique({ where: { confirmTokenHash: hash(token) } });
    if (!subscriber || !subscriber.confirmTokenExpiresAt || subscriber.confirmTokenExpiresAt < now) {
      throw AppError.badRequest("NEWSLETTER_LINK_INVALID", "Ce lien n'est plus valable. Inscrivez-vous à nouveau pour en recevoir un autre.");
    }
    await this.db.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { confirmedAt: now, confirmTokenHash: null, confirmTokenExpiresAt: null } });
    return { unsubscribeToken: subscriber.unsubscribeToken };
  }

  /** Idempotent; an unknown token gets the same answer (nothing to reveal). */
  async unsubscribe(token: string, now = new Date()): Promise<void> {
    await this.db.newsletterSubscriber.updateMany({
      where: { unsubscribeToken: token, unsubscribedAt: null },
      data: { unsubscribedAt: now, confirmTokenHash: null, confirmTokenExpiresAt: null },
    });
  }

  // ── Admin ──

  private readonly active = { confirmedAt: { not: null }, unsubscribedAt: null };

  async list(): Promise<AdminNewsletterResponse> {
    const [subscribers, activeCount, unsubscribedCount] = await Promise.all([
      this.db.newsletterSubscriber.findMany({ where: { confirmedAt: { not: null } }, orderBy: { confirmedAt: "desc" }, take: ADMIN_LIST_LIMIT }),
      this.db.newsletterSubscriber.count({ where: this.active }),
      this.db.newsletterSubscriber.count({ where: { confirmedAt: { not: null }, unsubscribedAt: { not: null } } }),
    ]);
    return {
      activeCount,
      unsubscribedCount,
      subscribers: subscribers.map((subscriber) => ({
        id: subscriber.id,
        email: subscriber.email,
        source: subscriber.source,
        consentedAtIso: subscriber.consentedAt.toISOString(),
        unsubscribedAtIso: subscriber.unsubscribedAt?.toISOString() ?? null,
      })),
    };
  }

  /** Active (confirmed, not unsubscribed) addresses only — what a mailing may use. */
  async csv(): Promise<string> {
    const subscribers = await this.db.newsletterSubscriber.findMany({ where: this.active, orderBy: { confirmedAt: "asc" } });
    const header = ["email", "source", "consentement_le", "confirme_le"].join(",");
    const rows = subscribers.map((subscriber) =>
      [subscriber.email, subscriber.source, subscriber.consentedAt.toISOString(), subscriber.confirmedAt!.toISOString()].map(csvCell).join(",")
    );
    return [header, ...rows].join("\r\n") + "\r\n";
  }
}

import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { AdminWaitlistResponse, JoinWaitlistRequest } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { MailerService } from "../auth/mailer.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";

const CONFIRM_TTL_MS = 7 * 86_400_000;
/** Never confirmed after this long: deleted (data minimisation). */
const UNCONFIRMED_KEPT_MS = 30 * 86_400_000;
/** A second submission this soon doesn't send another e-mail. */
const RESEND_AFTER_MS = 2 * 60_000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export const waitlistPaths = {
  confirm: (token: string) => `/main/liste-attente/confirmer?token=${encodeURIComponent(token)}`,
  unsubscribe: (token: string) => `/main/liste-attente/desinscription?token=${encodeURIComponent(token)}`,
};

/** Formula-looking cells are neutralised so the export can't run anything in a spreadsheet. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * "Prévenez-moi quand une épicerie ouvre près de chez moi", without an
 * account. Double opt-in: an entry counts only once its e-mail is
 * confirmed. Answers never reveal whether an address is already listed.
 */
@Injectable()
export class WaitlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async join(input: JoinWaitlistRequest, now = new Date()): Promise<void> {
    await this.db.waitlistEntry.deleteMany({ where: { confirmedAt: null, createdAt: { lt: new Date(now.getTime() - UNCONFIRMED_KEPT_MS) } } });

    const existing = await this.db.waitlistEntry.findUnique({ where: { email_postalCode: { email: input.email, postalCode: input.postalCode } } });
    const place = { city: input.city, latitude: input.latitude, longitude: input.longitude, role: input.role, consentAt: now };
    // Already confirmed and subscribed: nothing to confirm again, no e-mail.
    if (existing?.confirmedAt && !existing.unsubscribedAt) {
      await this.db.waitlistEntry.update({ where: { id: existing.id }, data: place });
      return;
    }
    if (existing && !existing.confirmedAt && now.getTime() - existing.updatedAt.getTime() < RESEND_AFTER_MS) return;

    const token = newToken();
    const pending = { ...place, confirmedAt: null, unsubscribedAt: null, confirmTokenHash: hash(token), confirmTokenExpiresAt: new Date(now.getTime() + CONFIRM_TTL_MS) };
    const entry = existing
      ? await this.db.waitlistEntry.update({ where: { id: existing.id }, data: pending })
      : await this.db.waitlistEntry.create({ data: { id: createId(), email: input.email, postalCode: input.postalCode, unsubscribeToken: newToken(), ...pending } });

    await this.mailer.sendWaitlistConfirmation(entry.email, {
      city: entry.city,
      role: entry.role,
      confirmPath: waitlistPaths.confirm(token),
      unsubscribePath: waitlistPaths.unsubscribe(entry.unsubscribeToken),
    });
  }

  async confirm(token: string, now = new Date()): Promise<{ city: string; postalCode: string; unsubscribeToken: string }> {
    const entry = await this.db.waitlistEntry.findUnique({ where: { confirmTokenHash: hash(token) } });
    if (!entry || !entry.confirmTokenExpiresAt || entry.confirmTokenExpiresAt < now) {
      throw AppError.badRequest("WAITLIST_LINK_INVALID", "Ce lien n'est plus valable. Inscrivez-vous à nouveau pour en recevoir un autre.");
    }
    await this.db.waitlistEntry.update({ where: { id: entry.id }, data: { confirmedAt: now, confirmTokenHash: null, confirmTokenExpiresAt: null } });
    return { city: entry.city, postalCode: entry.postalCode, unsubscribeToken: entry.unsubscribeToken };
  }

  /** Idempotent; an unknown token gets the same answer (nothing to reveal). */
  async unsubscribe(token: string, now = new Date()): Promise<void> {
    await this.db.waitlistEntry.updateMany({ where: { unsubscribeToken: token, unsubscribedAt: null }, data: { unsubscribedAt: now, confirmTokenHash: null, confirmTokenExpiresAt: null } });
  }

  // ── Admin ──

  private readonly counted = { confirmedAt: { not: null }, unsubscribedAt: null };

  /** Confirmed requests per postal code, busiest first. */
  async areas(): Promise<AdminWaitlistResponse> {
    const [entries, unconfirmedCount] = await Promise.all([
      this.db.waitlistEntry.findMany({ where: this.counted, select: { postalCode: true, city: true, role: true, confirmedAt: true }, orderBy: { confirmedAt: "desc" } }),
      this.db.waitlistEntry.count({ where: { confirmedAt: null, unsubscribedAt: null } }),
    ]);
    const areas = new Map<string, AdminWaitlistResponse["areas"][number]>();
    for (const entry of entries) {
      const area = areas.get(entry.postalCode) ?? { postalCode: entry.postalCode, city: entry.city, customers: 0, merchants: 0, latestAtIso: entry.confirmedAt!.toISOString() };
      if (entry.role === "MERCHANT") area.merchants += 1;
      else area.customers += 1;
      areas.set(entry.postalCode, area);
    }
    const sorted = [...areas.values()].sort((a, b) => b.customers + b.merchants - (a.customers + a.merchants) || a.postalCode.localeCompare(b.postalCode));
    return { areas: sorted, unconfirmedCount };
  }

  async csv(): Promise<string> {
    const entries = await this.db.waitlistEntry.findMany({ where: this.counted, orderBy: [{ postalCode: "asc" }, { confirmedAt: "asc" }] });
    const header = ["email", "role", "code_postal", "ville", "latitude", "longitude", "confirme_le"].join(",");
    const rows = entries.map((entry) =>
      [entry.email, entry.role === "MERCHANT" ? "epicier" : "client", entry.postalCode, entry.city, String(entry.latitude), String(entry.longitude), entry.confirmedAt!.toISOString()].map(csvCell).join(",")
    );
    return [header, ...rows].join("\r\n") + "\r\n";
  }
}

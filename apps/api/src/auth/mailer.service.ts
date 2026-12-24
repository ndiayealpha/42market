import { Injectable, Logger } from "@nestjs/common";
import { createTransport, type Transporter } from "nodemailer";

import {
  contactRequestEmailHtml,
  contactRequestEmailText,
  type ContactRequestEmail,
  storeRecommendationEmailHtml,
  storeRecommendationEmailText,
  type StoreRecommendationEmail,
  passwordResetEmailHtml,
  passwordResetEmailText,
  verificationEmailHtml,
  verificationEmailText,
  accountDeletedEmailHtml,
  accountDeletedEmailText,
  type NoticeEmail,
  noticeEmailHtml,
  noticeEmailText,
} from "./mailer.templates.js";

/**
 * SMTP failures never fail the calling request (register/forgot-password
 * must still succeed) — logged instead, and in non-production the link
 * itself is also logged so local dev works without a running Mailpit
 * (e.g. the no-Docker `pnpm local-db:up` setup, which doesn't include one).
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transporter: Transporter;
  private readonly appName = process.env.APP_NAME ?? "42 Markets";
  private readonly frontendUrl =
    process.env.FRONTEND_URL ?? "http://localhost:3000";
  private readonly from =
    process.env.SMTP_FROM ?? `"${this.appName}" <no-reply@42markets.dev>`;
  /** Where "Contactez-nous" messages land — the team's shared inbox. */
  private readonly contactInbox =
    process.env.CONTACT_INBOX_EMAIL ?? "contact@42markets.dev";

  constructor() {
    this.transporter = createTransport({
      host: process.env.SMTP_HOST ?? "localhost",
      port: Number(process.env.SMTP_PORT ?? 1025),
      secure: false,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
  }

  async sendVerificationEmail(
    to: string,
    firstName: string,
    token: string,
  ): Promise<void> {
    const link = `${this.frontendUrl}/auth/verify-email?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      subject: `Confirmez votre adresse e-mail — ${this.appName}`,
      html: verificationEmailHtml(this.appName, firstName, link),
      text: verificationEmailText(this.appName, firstName, link),
      devFallbackLink: link,
    });
  }

  async sendPasswordResetEmail(
    to: string,
    firstName: string,
    token: string,
  ): Promise<void> {
    const link = `${this.frontendUrl}/auth/reset-password?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      subject: `Réinitialisation de votre mot de passe — ${this.appName}`,
      html: passwordResetEmailHtml(this.appName, firstName, link),
      text: passwordResetEmailText(this.appName, firstName, link),
      devFallbackLink: link,
    });
  }

  /** The team approved the shop: it is now listed. */
  async sendApplicationApprovedEmail(
    to: string,
    managerName: string,
    shopName: string,
  ): Promise<void> {
    await this.sendNotice(to, `« ${shopName} » est validée — ${this.appName}`, {
      title: "Votre dossier est validé",
      greetingName: managerName,
      paragraphs: [
        `Bonne nouvelle : nous avons vérifié votre dossier pour « ${shopName} ».`,
        "Dernière étape avant d'être visible par les clients : depuis votre espace épicier, complétez la liste « Prête à recevoir des commandes » (horaires, produits en stock, alertes), puis cliquez sur « Ouvrir ma boutique ».",
      ],
      cta: {
        label: "Préparer mon ouverture",
        url: `${this.frontendUrl}/commercant`,
      },
    });
  }

  /** Double opt-in of the waitlist: nothing is counted until `confirmPath` is opened. */
  async sendWaitlistConfirmation(
    to: string,
    input: {
      city: string;
      role: "CUSTOMER" | "MERCHANT";
      confirmPath: string;
      unsubscribePath: string;
    },
  ): Promise<void> {
    const confirmUrl = `${this.frontendUrl}${input.confirmPath}`;
    const what =
      input.role === "MERCHANT"
        ? `Vous souhaitez ouvrir votre épicerie sur ${this.appName} à ${input.city}.`
        : `Vous souhaitez être prévenu quand une épicerie ${this.appName} ouvre près de ${input.city}.`;
    await this.sendNotice(
      to,
      `Confirmez votre inscription — ${this.appName}`,
      {
        title: "Confirmez votre inscription",
        greetingName: "",
        paragraphs: [
          what,
          "Confirmez votre adresse pour que votre demande soit prise en compte. Le lien est valable 7 jours.",
          `Ce n'était pas vous ? Ignorez cet e-mail : sans confirmation, l'inscription est supprimée. Pour vous désinscrire plus tard : ${this.frontendUrl}${input.unsubscribePath}`,
        ],
        cta: { label: "Confirmer mon inscription", url: confirmUrl },
      },
      confirmUrl,
    );
  }

  async sendNewsletterConfirmation(
    to: string,
    input: { confirmPath: string; unsubscribePath: string },
  ): Promise<void> {
    const confirmUrl = `${this.frontendUrl}${input.confirmPath}`;
    await this.sendNotice(
      to,
      `Confirmez votre inscription à la newsletter — ${this.appName}`,
      {
        title: "Confirmez votre inscription",
        greetingName: "",
        paragraphs: [
          `Vous souhaitez recevoir la newsletter Bons Plans de ${this.appName} : promotions et nouveautés des épiceries près de chez vous.`,
          "Confirmez votre adresse pour que votre inscription soit prise en compte. Le lien est valable 7 jours.",
          `Ce n'était pas vous ? Ignorez cet e-mail : sans confirmation, l'inscription est supprimée. Pour vous désinscrire plus tard : ${this.frontendUrl}${input.unsubscribePath}`,
        ],
        cta: { label: "Confirmer mon inscription", url: confirmUrl },
      },
      confirmUrl,
    );
  }

  async sendApplicationRejectedEmail(
    to: string,
    managerName: string,
    shopName: string,
    reason: string,
  ): Promise<void> {
    await this.sendNotice(
      to,
      `Votre demande pour « ${shopName} » — ${this.appName}`,
      {
        title: "Votre demande n'a pas été acceptée",
        greetingName: managerName,
        paragraphs: [
          `Nous avons étudié votre demande d'ouverture pour « ${shopName} » et ne pouvons pas l'accepter en l'état.`,
          `Motif : ${reason}`,
          "Répondez simplement à cet e-mail si vous souhaitez compléter votre dossier.",
        ],
      },
    );
  }

  /** The platform team approved a shop's move to another postal code. */
  async sendAddressChangeApprovedEmail(
    to: string,
    name: string,
    shopName: string,
    address: string,
  ): Promise<void> {
    await this.sendNotice(
      to,
      `Nouvelle adresse de « ${shopName} » validée — ${this.appName}`,
      {
        title: "Votre nouvelle adresse est validée",
        greetingName: name,
        paragraphs: [
          `L'équipe ${this.appName} a validé la nouvelle adresse de « ${shopName} » : ${address}.`,
          "Les clients la voient dès maintenant, sur la carte comme sur votre page.",
        ],
      },
    );
  }

  /** The platform team turned a shop's move down: the former address stays. */
  async sendAddressChangeRejectedEmail(
    to: string,
    name: string,
    shopName: string,
    address: string,
    reason: string,
  ): Promise<void> {
    await this.sendNotice(
      to,
      `Changement d'adresse de « ${shopName} » — ${this.appName}`,
      {
        title: "Votre changement d'adresse n'a pas été validé",
        greetingName: name,
        paragraphs: [
          `Nous n'avons pas validé la nouvelle adresse demandée pour « ${shopName} » (${address}). L'adresse actuelle reste affichée aux clients.`,
          `Motif : ${reason}`,
          "Répondez simplement à cet e-mail pour en discuter avec nous.",
        ],
      },
    );
  }

  /** The platform team took the shop offline (admin "Suspendre"). */
  async sendShopSuspendedEmail(
    to: string,
    managerName: string,
    shopName: string,
    reason: string | null,
  ): Promise<void> {
    await this.sendNotice(
      to,
      `« ${shopName} » est suspendue — ${this.appName}`,
      {
        title: "Votre épicerie est suspendue",
        greetingName: managerName,
        paragraphs: [
          `L'équipe ${this.appName} a suspendu « ${shopName} » : elle n'apparaît plus aux clients et ne reçoit plus de commandes.`,
          ...(reason ? [`Motif : ${reason}`] : []),
          "Répondez simplement à cet e-mail pour en discuter avec nous.",
        ],
      },
    );
  }

  /** The platform team put a suspended shop back online. */
  async sendShopReactivatedEmail(
    to: string,
    managerName: string,
    shopName: string,
  ): Promise<void> {
    await this.sendNotice(
      to,
      `« ${shopName} » est de nouveau en ligne — ${this.appName}`,
      {
        title: "Votre épicerie est réactivée",
        greetingName: managerName,
        paragraphs: [
          `« ${shopName} » est de nouveau visible des clients sur ${this.appName} et peut recevoir des commandes.`,
        ],
      },
    );
  }

  /** "Join my shop's team" — the link carries a single-use token. */
  async sendShopInvitationEmail(
    to: string,
    shopName: string,
    inviterName: string,
    roleLabel: string,
    token: string,
  ): Promise<void> {
    const link = `${this.frontendUrl}/main/invitations/${encodeURIComponent(token)}`;
    await this.sendNotice(
      to,
      `${inviterName} vous invite chez « ${shopName} » — ${this.appName}`,
      {
        title: "Invitation à rejoindre une épicerie",
        greetingName: to,
        paragraphs: [
          `${inviterName} vous invite à rejoindre l'équipe de « ${shopName} » sur ${this.appName}, en tant que ${roleLabel}.`,
          `Connectez-vous (ou créez votre compte) avec cette adresse e-mail, puis acceptez l'invitation. Le lien est valable 7 jours.`,
        ],
        cta: { label: "Voir l'invitation", url: link },
      },
      link,
    );
  }

  /** An update about one of the customer's orders (ready, reminder, refused, expired) — `path` is the app page the button opens. */
  async sendOrderNotice(
    to: string,
    subject: string,
    notice: Omit<NoticeEmail, "cta"> & { cta: { label: string; path: string } },
  ): Promise<boolean> {
    const { cta, ...rest } = notice;
    return this.send({
      to,
      subject: `${subject} — ${this.appName}`,
      html: noticeEmailHtml(this.appName, {
        ...rest,
        cta: { label: cta.label, url: `${this.frontendUrl}${cta.path}` },
      }),
      text: noticeEmailText({
        ...rest,
        cta: { label: cta.label, url: `${this.frontendUrl}${cta.path}` },
      }),
    });
  }

  private async sendNotice(
    to: string,
    subject: string,
    notice: NoticeEmail,
    devFallbackLink?: string,
  ): Promise<void> {
    await this.send({
      to,
      subject,
      html: noticeEmailHtml(this.appName, notice),
      text: noticeEmailText(notice),
      devFallbackLink,
    });
  }

  /** Sent to the address the account had, right after it was erased. */
  async sendAccountDeletedEmail(to: string, firstName: string): Promise<void> {
    await this.send({
      to,
      subject: `Votre compte a été supprimé — ${this.appName}`,
      html: accountDeletedEmailHtml(this.appName, firstName),
      text: accountDeletedEmailText(this.appName, firstName),
    });
  }

  /** Returns false when the SMTP send failed (the request itself is already saved by the caller). */
  async sendContactRequest(request: ContactRequestEmail): Promise<boolean> {
    return this.send({
      to: this.contactInbox,
      // User input in a header: collapse any line break so it can never add a header.
      subject: `[Contact] ${request.motifLabel} — ${request.fullName.replace(/\s+/g, " ")}`,
      html: contactRequestEmailHtml(this.appName, request),
      text: contactRequestEmailText(this.appName, request),
    });
  }

  async sendStoreRecommendation(
    recommendation: StoreRecommendationEmail,
  ): Promise<boolean> {
    return this.send({
      to: this.contactInbox,
      // User input in a header: collapse any line break so it can never add a header.
      subject: `[Recommandation] ${recommendation.shopName.replace(/\s+/g, " ")} — ${recommendation.area.replace(/\s+/g, " ")}`,
      html: storeRecommendationEmailHtml(this.appName, recommendation),
      text: storeRecommendationEmailText(this.appName, recommendation),
    });
  }

  private async send(options: {
    to: string;
    subject: string;
    html: string;
    text: string;
    devFallbackLink?: string;
  }): Promise<boolean> {
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });
      return true;
    } catch (error) {
      this.logger.warn(
        `Failed to send email to ${options.to}: ${(error as Error).message}`,
      );
      if (options.devFallbackLink && process.env.NODE_ENV !== "production") {
        this.logger.warn(
          `[dev only] link that would have been emailed to ${options.to}: ${options.devFallbackLink}`,
        );
      }
      return false;
    }
  }
}

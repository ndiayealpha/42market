function escapeHtml(value: string): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => entities[char] ?? char);
}

function layout(appName: string, title: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
            <tr>
              <td style="padding:32px 32px 0;">
                <h1 style="margin:0 0 16px;font-size:20px;color:#1a1a1a;">${escapeHtml(appName)}</h1>
                ${bodyHtml}
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0;font-size:12px;color:#aaa;">${escapeHtml(title)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function verificationEmailHtml(appName: string, firstName: string, link: string): string {
  return layout(
    appName,
    "E-mail de vérification",
    `
      <p style="margin:0 0 16px;font-size:15px;color:#1a1a1a;">Bonjour ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#444;">
        Merci de votre inscription sur ${escapeHtml(appName)}. Pour activer votre compte, confirmez votre adresse e-mail en cliquant sur le bouton ci-dessous.
      </p>
      <p style="margin:0 0 24px;text-align:center;">
        <a href="${link}" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 28px;border-radius:8px;">Vérifier mon adresse e-mail</a>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#777;">Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :</p>
      <p style="margin:0 0 16px;font-size:13px;word-break:break-all;color:#555;">${link}</p>
      <p style="margin:0 0 16px;font-size:13px;color:#777;">Ce lien expire dans 1 heure.</p>
      <p style="margin:0 0 24px;font-size:13px;color:#999;">Vous n'êtes pas à l'origine de cette inscription ? Ignorez simplement cet e-mail.</p>
    `
  );
}

export function verificationEmailText(appName: string, firstName: string, link: string): string {
  return `Bonjour ${firstName},

Merci de votre inscription sur ${appName}. Confirmez votre adresse e-mail en ouvrant ce lien :
${link}

Ce lien expire dans 1 heure.

Vous n'êtes pas à l'origine de cette inscription ? Ignorez simplement cet e-mail.`;
}

export function passwordResetEmailHtml(appName: string, firstName: string, link: string): string {
  return layout(
    appName,
    "Réinitialisation de mot de passe",
    `
      <p style="margin:0 0 16px;font-size:15px;color:#1a1a1a;">Bonjour ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#444;">
        Vous avez demandé la réinitialisation de votre mot de passe sur ${escapeHtml(appName)}. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.
      </p>
      <p style="margin:0 0 24px;text-align:center;">
        <a href="${link}" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 28px;border-radius:8px;">Réinitialiser mon mot de passe</a>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#777;">Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :</p>
      <p style="margin:0 0 16px;font-size:13px;word-break:break-all;color:#555;">${link}</p>
      <p style="margin:0 0 16px;font-size:13px;color:#777;">Ce lien expire dans 1 heure.</p>
      <p style="margin:0 0 24px;font-size:13px;color:#999;">Vous n'êtes pas à l'origine de cette demande ? Ignorez simplement cet e-mail, votre mot de passe actuel reste valide.</p>
    `
  );
}

export function passwordResetEmailText(appName: string, firstName: string, link: string): string {
  return `Bonjour ${firstName},

Vous avez demandé la réinitialisation de votre mot de passe sur ${appName}. Ouvrez ce lien pour en choisir un nouveau :
${link}

Ce lien expire dans 1 heure.

Vous n'êtes pas à l'origine de cette demande ? Ignorez simplement cet e-mail, votre mot de passe actuel reste valide.`;
}

export function accountDeletedEmailHtml(appName: string, firstName: string): string {
  return layout(
    appName,
    "Compte supprimé",
    `
      <p style="margin:0 0 16px;font-size:15px;color:#1a1a1a;">Bonjour ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#444;">
        Votre compte ${escapeHtml(appName)} a bien été supprimé. Vos informations personnelles (nom, e-mail, téléphone), votre cabas, vos favoris et vos notifications ont été effacés.
      </p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#444;">
        L'historique de vos commandes est conservé sans aucune donnée vous identifiant, pour la comptabilité des épiceries.
      </p>
      <p style="margin:0 0 24px;font-size:13px;color:#999;">Vous n'êtes pas à l'origine de cette suppression ? Répondez à cet e-mail.</p>
    `
  );
}

export function accountDeletedEmailText(appName: string, firstName: string): string {
  return `Bonjour ${firstName},

Votre compte ${appName} a bien été supprimé. Vos informations personnelles (nom, e-mail, téléphone), votre cabas, vos favoris et vos notifications ont été effacés.

L'historique de vos commandes est conservé sans aucune donnée vous identifiant, pour la comptabilité des épiceries.

Vous n'êtes pas à l'origine de cette suppression ? Répondez à cet e-mail.`;
}

/** A short notice: greeting, paragraphs, optional button. Every value is escaped. */
export interface NoticeEmail {
  title: string;
  greetingName: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
}

export function noticeEmailHtml(appName: string, notice: NoticeEmail): string {
  const paragraphs = notice.paragraphs.map((text) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#444;">${escapeHtml(text)}</p>`).join("");
  const cta = notice.cta
    ? `<p style="margin:8px 0 24px;text-align:center;"><a href="${escapeHtml(notice.cta.url)}" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 28px;border-radius:8px;">${escapeHtml(notice.cta.label)}</a></p>
       <p style="margin:0 0 16px;font-size:13px;word-break:break-all;color:#555;">${escapeHtml(notice.cta.url)}</p>`
    : "";
  return layout(appName, notice.title, `<p style="margin:0 0 16px;font-size:15px;color:#1a1a1a;">Bonjour${notice.greetingName ? ` ${escapeHtml(notice.greetingName)}` : ""},</p>${paragraphs}${cta}`);
}

export function noticeEmailText(notice: NoticeEmail): string {
  return [`Bonjour${notice.greetingName ? ` ${notice.greetingName}` : ""},`, ...notice.paragraphs, ...(notice.cta ? [`${notice.cta.label} : ${notice.cta.url}`] : [])].join("\n\n");
}

export interface ContactRequestEmail {
  id: string;
  fullName: string;
  phone: string;
  motifLabel: string;
  /** Name of the épicerie the message is about, if the sender picked one. */
  shopName: string | null;
  message: string;
  createdAt: Date;
}

const contactDateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });

/** Sent to the team inbox — every field is user input, so every field is escaped. */
export function contactRequestEmailHtml(appName: string, request: ContactRequestEmail): string {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;font-size:13px;color:#777;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:4px 0;font-size:14px;color:#1a1a1a;">${escapeHtml(value)}</td></tr>`;
  return layout(
    appName,
    `Message de contact ${request.id}`,
    `
      <p style="margin:0 0 16px;font-size:15px;color:#1a1a1a;">Nouveau message reçu via le formulaire de contact.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
        ${row("Motif", request.motifLabel)}
        ${row("Nom", request.fullName)}
        ${row("Téléphone", request.phone)}
        ${row("Épicerie", request.shopName ?? "Aucune")}
        ${row("Reçu le", contactDateFormatter.format(request.createdAt))}
      </table>
      <p style="margin:0 0 24px;padding:16px;background:#f4f4f5;border-radius:8px;font-size:14px;line-height:1.5;color:#1a1a1a;white-space:pre-wrap;">${escapeHtml(request.message)}</p>
    `
  );
}

export function contactRequestEmailText(appName: string, request: ContactRequestEmail): string {
  return `Nouveau message reçu via le formulaire de contact de ${appName}.

Motif : ${request.motifLabel}
Nom : ${request.fullName}
Téléphone : ${request.phone}
Épicerie : ${request.shopName ?? "Aucune"}
Reçu le : ${contactDateFormatter.format(request.createdAt)}

${request.message}

Référence : ${request.id}`;
}

export interface StoreRecommendationEmail {
  id: string;
  shopName: string;
  area: string;
  address: string | null;
  /** Already turned into French labels by the caller. */
  specialties: string[];
  reason: string | null;
  shopContact: string | null;
  email: string | null;
  notifyWhenJoined: boolean;
  createdAt: Date;
}

/** Sent to the team inbox — every field is user input, so every field is escaped. */
export function storeRecommendationEmailHtml(appName: string, recommendation: StoreRecommendationEmail): string {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;font-size:13px;color:#777;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:4px 0;font-size:14px;color:#1a1a1a;">${escapeHtml(value)}</td></tr>`;
  return layout(
    appName,
    `Recommandation d'épicerie ${recommendation.id}`,
    `
      <p style="margin:0 0 16px;font-size:15px;color:#1a1a1a;">Nouvelle épicerie recommandée par un visiteur.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
        ${row("Épicerie", recommendation.shopName)}
        ${row("Quartier / commune", recommendation.area)}
        ${row("Adresse", recommendation.address ?? "Non précisée")}
        ${row("Spécialités", recommendation.specialties.join(", ") || "Non précisées")}
        ${row("Contact boutique", recommendation.shopContact ?? "Non précisé")}
        ${row("Email du visiteur", recommendation.email ?? "Non communiqué")}
        ${row("À prévenir à l'ouverture", recommendation.notifyWhenJoined ? "Oui" : "Non")}
        ${row("Reçue le", contactDateFormatter.format(recommendation.createdAt))}
      </table>
      ${recommendation.reason ? `<p style="margin:0 0 24px;padding:16px;background:#f4f4f5;border-radius:8px;font-size:14px;line-height:1.5;color:#1a1a1a;white-space:pre-wrap;">${escapeHtml(recommendation.reason)}</p>` : ""}
    `
  );
}

export function storeRecommendationEmailText(appName: string, recommendation: StoreRecommendationEmail): string {
  return `Nouvelle épicerie recommandée via ${appName}.

Épicerie : ${recommendation.shopName}
Quartier / commune : ${recommendation.area}
Adresse : ${recommendation.address ?? "Non précisée"}
Spécialités : ${recommendation.specialties.join(", ") || "Non précisées"}
Contact boutique : ${recommendation.shopContact ?? "Non précisé"}
Email du visiteur : ${recommendation.email ?? "Non communiqué"}
À prévenir à l'ouverture : ${recommendation.notifyWhenJoined ? "Oui" : "Non"}
Reçue le : ${contactDateFormatter.format(recommendation.createdAt)}
${recommendation.reason ? `\n${recommendation.reason}\n` : ""}
Référence : ${recommendation.id}`;
}

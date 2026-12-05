import type { IconName } from "@/src/components/atoms/Icon/Icon";
import { formatLongDate } from "@/src/lib/format";

export interface NotificationPreferences {
  emailOnOrderReady: boolean;
  /** Browser notifications for this account — sent only to browsers subscribed via `WebPushGateway` (see `public/sw.js`). */
  webPushEnabled: boolean;
  terroirNewsletter: boolean;
}

export interface AccountSettingsSummary {
  email: string;
  /** Raw, unmasked — masking happens in the repository (the data-layer boundary), never in a component. Null when the account has no phone. */
  phone: string | null;
  /** N4 (2026-11-17 UAT): the Notifications page's "Alertes e-mail de retrait" switch still gates on phone verification (pre-existing rule, not asked to change) — flagged in the report as a wording/logic mismatch now that the channel is e-mail, not SMS. */
  isPhoneVerified: boolean;
  /** Last password change; null = never changed since signup. */
  passwordChangedAtIso: string | null;
}

/** "+33 6 42 ** ** 18" — keeps the first 3 groups and the last group, masks everything between. */
export function maskPhone(phone: string): string {
  const groups = phone.trim().split(/\s+/);
  if (groups.length <= 4) return phone;
  return groups.map((group, index) => (index < 3 || index === groups.length - 1 ? group : "**")).join(" ");
}

/** "Mot de passe modifié le 3 décembre 2026" / "Mot de passe d'origine" — only what's actually known (there is no two-factor auth to report on). */
export function formatSecurityLabel(passwordChangedAtIso: string | null): string {
  return passwordChangedAtIso ? `Mot de passe modifié le ${formatLongDate(passwordChangedAtIso)}` : "Mot de passe défini à l'inscription";
}

export type SettingsRow =
  | { id: string; icon: IconName; title: string; description: string; trailing: "chevron"; href: string }
  | { id: string; icon: IconName; title: string; description: string; trailing: "action"; actionLabel: string; href: string };

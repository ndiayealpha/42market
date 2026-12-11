import type { AccountSettingsSummary, NotificationPreferences } from "@/src/domain/account-settings";

export const ACCOUNT_SETTINGS: AccountSettingsSummary = {
  email: "aissatou@example.com",
  phone: "+33 6 42 18 90 18", // not in the maquette (shown pre-masked there) — plausible placeholder, flagged
  isPhoneVerified: true,
  passwordChangedAtIso: "2026-10-12T09:30:00Z",
};

export const NOTIFICATION_PREFERENCES: NotificationPreferences = {
  emailOnOrderReady: true,
  webPushEnabled: true,
  terroirNewsletter: false,
};

/** Fixture for user id "2" ("Admin" test login) — a coherent email this time, and a different combination (password never changed, notifications off) to also cover those branches live. */
export const ADMIN_ACCOUNT_SETTINGS: AccountSettingsSummary = {
  email: "admin@example.com",
  phone: "+33 6 00 11 22 33",
  isPhoneVerified: false,
  passwordChangedAtIso: null,
};

export const ADMIN_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  emailOnOrderReady: false,
  webPushEnabled: false,
  terroirNewsletter: true,
};

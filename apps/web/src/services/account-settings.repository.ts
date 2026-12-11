import type { AccountSettingsResponse } from "@42markets/contracts";

import type { AccountSettingsSummary, NotificationPreferences } from "@/src/domain/account-settings";

export interface AccountSettingsRepository {
  getSettings(userId: string): Promise<AccountSettingsSummary | null>;
  getNotificationPreferences(userId: string): Promise<NotificationPreferences | null>;
  updateNotificationPreferences(userId: string, preferences: NotificationPreferences): Promise<NotificationPreferences>;
}

/**
 * Real implementation — `GET /api/account/settings`, `PATCH
 * /api/account/notification-preferences`, thin Next.js routes proxying
 * apps/api. `userId` is accepted (kept for call-site/interface parity,
 * matching the other repositories in this app) but unused: the backend
 * derives the account from the authenticated session, never a client-
 * supplied id (see apps/api's AccountController).
 */
export const accountSettingsRepository: AccountSettingsRepository = {
  async getSettings() {
    const response = await fetch("/api/account/settings", { cache: "no-store" });
    if (!response.ok) return null;
    const json: { data: AccountSettingsResponse } = await response.json();
    const { email, phone, isPhoneVerified, passwordChangedAtIso } = json.data;
    return { email, phone, isPhoneVerified, passwordChangedAtIso };
  },

  async getNotificationPreferences() {
    const response = await fetch("/api/account/settings", { cache: "no-store" });
    if (!response.ok) return null;
    const json: { data: AccountSettingsResponse } = await response.json();
    return json.data.notificationPreferences;
  },

  async updateNotificationPreferences(_userId, preferences) {
    const response = await fetch("/api/account/notification-preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preferences),
    });
    const json: { data: NotificationPreferences } = await response.json();
    return json.data;
  },

};

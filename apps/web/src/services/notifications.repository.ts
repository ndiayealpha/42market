import type { NotificationCountsResponse, NotificationDto, NotificationsPageResponse } from "@42markets/contracts";

import type { Notification, NotificationCategory, NotificationCounts, NotificationStatusFilter } from "@/src/domain/notifications";
import { assertOk } from "@/src/lib/backend/request-error";

export interface NotificationsPage {
  notifications: Notification[];
  nextCursor: number | null;
  totalCount: number;
}

export interface GetNotificationsParams {
  status: NotificationStatusFilter;
  category: NotificationCategory | "all";
  cursor: number;
}

export interface NotificationsRepository {
  getNotifications(params: GetNotificationsParams): Promise<NotificationsPage>;
  getCounts(status: NotificationStatusFilter): Promise<NotificationCounts>;
  markAsRead(id: string): Promise<void>;
  markAllAsRead(): Promise<void>;
}

function toNotification(dto: NotificationDto): Notification {
  // The backend stores `type` + a flexible `payload` (see apps/api's
  // Notification model) — flattened back into the frontend's own
  // discriminated union, which it already validates by `type` everywhere.
  return { id: dto.id, type: dto.type, isRead: dto.isRead, createdAtIso: dto.createdAtIso, ...dto.payload } as Notification;
}

/**
 * Real implementation — `GET/POST /api/notifications*`, thin Next.js routes
 * proxying apps/api. Per-user now (the mock before this was one array
 * shared by every signed-in session, a real bug). Order notices (ready,
 * reminder, refused, expired) are written by apps/api itself — the pickup
 * reminder by apps/worker's sweep, never by the browser.
 */
export const notificationsRepository: NotificationsRepository = {
  async getNotifications({ status, category, cursor }) {
    const response = await fetch(`/api/notifications?status=${status}&category=${category}&cursor=${cursor}`, {
      cache: "no-store",
    });
    // A failure is an error state, not "no notifications".
    assertOk(response);
    const json: { data: NotificationsPageResponse } = await response.json();
    return {
      notifications: json.data.notifications.map(toNotification),
      nextCursor: json.data.nextCursor,
      totalCount: json.data.totalCount,
    };
  },

  async getCounts(status) {
    const response = await fetch(`/api/notifications/counts?status=${status}`, { cache: "no-store" });
    // Signed out: nothing to count (the header badge stays empty, and a 401 isn't retried).
    if (response.status === 401) return { total: 0, unread: 0, byCategory: [], averagePerDay: 0 };
    assertOk(response);
    const json: { data: NotificationCountsResponse } = await response.json();
    return json.data;
  },

  async markAsRead(id) {
    assertOk(await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "POST" }));
  },

  async markAllAsRead() {
    assertOk(await fetch("/api/notifications/read-all", { method: "POST" }));
  },
};

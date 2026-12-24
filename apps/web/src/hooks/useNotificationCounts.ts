"use client";

import { useQuery } from "@tanstack/react-query";

import type { NotificationStatusFilter } from "@/src/domain/notifications";
import { useSession } from "@/src/features/auth";
import { notificationsRepository } from "@/src/services/notifications.repository";

/** Signed-in visitors only (the header asks on every page; an anonymous one used to get a 401 each time). */
export function useNotificationCounts(status: NotificationStatusFilter) {
  const { isAuthenticated } = useSession();
  const query = useQuery({
    queryKey: ["notifications", "counts", status],
    queryFn: () => notificationsRepository.getCounts(status),
    enabled: isAuthenticated,
  });
  return {
    counts: (isAuthenticated ? query.data : undefined) ?? { total: 0, unread: 0, byCategory: [], averagePerDay: 0 },
    isLoading: isAuthenticated && query.isPending,
    isError: isAuthenticated && query.isError,
  };
}

/** The Header badge / page pastille only ever need the global unread count, independent of any active filter. */
export function useUnreadNotificationsCount() {
  const { counts } = useNotificationCounts("all");
  return counts.unread;
}

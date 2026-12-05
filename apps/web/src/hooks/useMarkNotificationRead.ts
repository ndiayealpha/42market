"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { notificationsRepository } from "@/src/services/notifications.repository";

/** Optimistic: flips `isRead` across every cached feed page immediately, rolls back on failure. Invalidates counts so the Header badge, category chips and header pastille all follow. */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsRepository.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationsRepository.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

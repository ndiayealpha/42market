"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { mockNotificationsRepository } from "@/src/services/notifications.repository";

/** N5's automatic reminder, mocked like the rest of the project (no real e-mail service) — pushes a notification instead, invalidating the feed/badge queries only when it was actually the first send for that order. */
export function useSendPickupReminder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: mockNotificationsRepository.sendPickupReminder,
    onSuccess: ({ sent }) => {
      if (sent) queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

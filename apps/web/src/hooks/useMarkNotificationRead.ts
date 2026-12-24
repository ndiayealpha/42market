"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { isUnauthorized } from "@/src/lib/backend/request-error";
import { useToast } from "@/src/providers/toast-provider";
import { notificationsRepository } from "@/src/services/notifications.repository";

import { useSignInRedirect } from "./useSignInRedirect";

/** Shared failure feedback: a lapsed session goes back through login, anything else says it failed (the feed refetches its real state). */
function useMarkReadFailure() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const redirectToSignIn = useSignInRedirect();
  return (error: unknown) => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    if (isUnauthorized(error)) {
      redirectToSignIn();
      return;
    }
    toast.show("Impossible de marquer comme lu. Réessayez.", "error");
  };
}

/** Optimistic: flips `isRead` across every cached feed page immediately, rolls back on failure. Invalidates counts so the Header badge, category chips and header pastille all follow. */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const onError = useMarkReadFailure();

  return useMutation({
    mutationFn: (id: string) => notificationsRepository.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError,
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const onError = useMarkReadFailure();

  return useMutation({
    mutationFn: () => notificationsRepository.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError,
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useState, useSyncExternalStore } from "react";

import { needsHomeScreenForPush, readDeviceSignals } from "@/src/lib/push/home-screen";
import { webPushGateway, type WebPushPermission } from "@/src/services/web-push.gateway";

const noSubscription = () => () => {};

/**
 * The "Notifications Web" switch's state: whether the server can send
 * pushes at all (VAPID keys), this browser's permission, and the
 * subscribe/unsubscribe actions.
 */
export function useWebPush() {
  const config = useQuery({ queryKey: ["push", "config"], queryFn: () => webPushGateway.getConfig(), staleTime: 5 * 60_000 });
  // The permission lives in the browser: "default" on the server (no `Notification` there), read live on
  // the client. Nothing notifies its changes, so the actions below bump `refresh` to re-read it.
  const [, setRefresh] = useState(0);
  const permission = useSyncExternalStore<WebPushPermission>(noSubscription, () => webPushGateway.getPermission(), () => "default");
  const needsHomeScreen = useSyncExternalStore(noSubscription, () => needsHomeScreenForPush(readDeviceSignals()), () => false);

  const enable = useCallback(async () => {
    const publicKey = config.data?.publicKey;
    if (!publicKey) throw new Error("Les notifications navigateur ne sont pas encore disponibles.");
    try {
      await webPushGateway.subscribe(publicKey);
    } finally {
      setRefresh((count) => count + 1);
    }
  }, [config.data?.publicKey]);

  const disable = useCallback(() => webPushGateway.unsubscribe(), []);

  return {
    /** The server has VAPID keys. */
    isAvailable: config.data?.enabled ?? false,
    isLoading: config.isPending,
    permission,
    /** iPhone/iPad in a browser tab: push only works once the site is on the home screen and opened from there. */
    needsHomeScreen,
    enable,
    disable,
  };
}

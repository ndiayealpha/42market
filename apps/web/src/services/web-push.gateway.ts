import type { PushConfigResponse } from "@42markets/contracts";

import { sameKey, urlBase64ToUint8Array } from "@/src/lib/push/push-keys";

const SERVICE_WORKER_URL = "/sw.js";

export type WebPushPermission = NotificationPermission | "unsupported";

/**
 * Browser notifications, end to end: the server's VAPID config, the
 * permission prompt, the service worker (`public/sw.js`, registered only
 * when the user turns push on) and the subscription stored by apps/api.
 */
export interface WebPushGateway {
  getConfig(): Promise<PushConfigResponse>;
  getPermission(): WebPushPermission;
  /** Asks permission, registers the service worker, subscribes and saves the subscription server-side. */
  subscribe(publicKey: string): Promise<void>;
  /** Removes this browser's subscription (here and server-side). */
  unsubscribe(): Promise<void>;
}

function isSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}

async function apiError(response: Response, fallback: string): Promise<Error> {
  const json: { message?: string } = await response.json().catch(() => ({}));
  return new Error(json.message ?? fallback);
}

export const webPushGateway: WebPushGateway = {
  async getConfig() {
    const response = await fetch("/api/push/config", { cache: "no-store" });
    if (!response.ok) return { enabled: false, publicKey: null };
    const json: { data: PushConfigResponse } = await response.json();
    return json.data;
  },

  getPermission() {
    return isSupported() ? window.Notification.permission : "unsupported";
  },

  async subscribe(publicKey) {
    if (!isSupported()) throw new Error("Ce navigateur ne prend pas en charge les notifications.");
    const permission = await window.Notification.requestPermission();
    if (permission !== "granted") throw new Error("Autorisation refusée — activez les notifications dans les réglages du navigateur.");

    await navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: "/" });
    const registration = await navigator.serviceWorker.ready;
    const applicationServerKey = urlBase64ToUint8Array(publicKey);
    let subscription = await registration.pushManager.getSubscription();
    // Subscribed earlier with another server key: start over.
    if (subscription && !sameKey(subscription.options.applicationServerKey, applicationServerKey)) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });

    const response = await fetch("/api/push/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });
    if (!response.ok) throw await apiError(response, "L'activation des notifications a échoué.");
  },

  async unsubscribe() {
    if (!isSupported()) return;
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    const { endpoint } = subscription;
    await subscription.unsubscribe();
    await fetch("/api/push/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint }) });
  },
};

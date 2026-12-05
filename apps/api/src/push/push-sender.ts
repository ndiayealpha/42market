import { createRequire } from "node:module";

import type * as WebPush from "web-push";

// web-push is CommonJS without a default export: required, not imported, so
// it loads the same way under Node's ESM and the jest ESM harness.
const webpush = createRequire(import.meta.url)("web-push") as typeof WebPush;

/** VAPID identity of this server — absent keys mean web push is off. */
export interface PushConfig {
  publicKey: string | null;
  privateKey: string | null;
  subject: string;
}

export const PUSH_CONFIG = Symbol("PUSH_CONFIG");
export const PUSH_SENDER = Symbol("PUSH_SENDER");

export function pushConfigFromEnv(): PushConfig {
  return {
    publicKey: process.env.VAPID_PUBLIC_KEY?.trim() || null,
    privateKey: process.env.VAPID_PRIVATE_KEY?.trim() || null,
    subject: process.env.VAPID_SUBJECT?.trim() || "mailto:contact@42markets.dev",
  };
}

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/**
 * Delivers one encrypted message to one browser. Throws on failure; an error
 * with `statusCode` 404/410 means the browser dropped the subscription.
 * Injectable so tests swap in a fake (no network).
 */
export interface PushSender {
  send(target: PushTarget, payload: string, config: PushConfig): Promise<void>;
}

/** The real one: web-push (RFC 8291 encryption + VAPID). */
export const webPushSender: PushSender = {
  async send(target, payload, config) {
    if (!config.publicKey || !config.privateKey) throw new Error("Web push is not configured");
    await webpush.sendNotification(target, payload, {
      vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey },
      // A notification about an order is useless after a day.
      TTL: 24 * 3600,
      urgency: "high",
    });
  },
};

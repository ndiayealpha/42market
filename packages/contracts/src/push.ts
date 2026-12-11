import { z } from "zod";

/** `GET /push/config` — public. `enabled` is false when the server has no VAPID keys. */
export const pushConfigResponseSchema = z.object({
  enabled: z.boolean(),
  publicKey: z.string().nullable(),
});
export type PushConfigResponse = z.infer<typeof pushConfigResponseSchema>;

/** `POST /push/subscriptions` — a browser's `PushSubscription.toJSON()`. */
export const pushSubscriptionRequestSchema = z.object({
  endpoint: z.url().max(2048),
  keys: z.object({ p256dh: z.string().min(1).max(512), auth: z.string().min(1).max(512) }),
});
export type PushSubscriptionRequest = z.infer<typeof pushSubscriptionRequestSchema>;

/** `DELETE /push/subscriptions` — the browser forgets this endpoint. */
export const pushUnsubscribeRequestSchema = z.object({ endpoint: z.url().max(2048) });
export type PushUnsubscribeRequest = z.infer<typeof pushUnsubscribeRequestSchema>;

/** What the service worker receives (JSON payload of the push message). */
export const pushMessageSchema = z.object({
  title: z.string(),
  body: z.string(),
  /** App path opened on click. */
  url: z.string(),
  tag: z.string().optional(),
  /** Stays on screen until dismissed and rings again even if a notification with the same tag is shown (new orders for the shop). */
  urgent: z.boolean().optional(),
});
export type PushMessage = z.infer<typeof pushMessageSchema>;

import { z } from "zod";

import { isoTimestampSchema } from "./common.js";

export const notificationStatusFilterSchema = z.enum(["all", "unread"]);
export type NotificationStatusFilterDto = z.infer<typeof notificationStatusFilterSchema>;

export const notificationCategorySchema = z.enum(["arrivages-stocks", "ventes-flash", "recettes", "avis-epiceries"]);
export type NotificationCategoryDto = z.infer<typeof notificationCategorySchema>;

export const notificationCategoryOrAllSchema = z.union([notificationCategorySchema, z.literal("all")]);
export type NotificationCategoryOrAllDto = z.infer<typeof notificationCategoryOrAllSchema>;

/**
 * `type` matches apps/web's `NotificationType` union; `payload` is whatever
 * that variant's extra fields are (title/description/href/storeName/...) —
 * kept opaque here, the frontend already knows each variant's shape (see
 * domain/notifications.ts) and merges `payload` back onto its own union.
 */
export const notificationDtoSchema = z.object({
  id: z.string(),
  type: z.string(),
  payload: z.record(z.string(), z.unknown()),
  isRead: z.boolean(),
  createdAtIso: isoTimestampSchema,
});
export type NotificationDto = z.infer<typeof notificationDtoSchema>;

export const notificationsPageResponseSchema = z.object({
  notifications: z.array(notificationDtoSchema),
  nextCursor: z.number().int().nullable(),
  totalCount: z.number().int(),
});
export type NotificationsPageResponse = z.infer<typeof notificationsPageResponseSchema>;

export const notificationCategoryCountSchema = z.object({
  category: notificationCategorySchema,
  total: z.number().int(),
  unread: z.number().int(),
});

export const notificationCountsResponseSchema = z.object({
  total: z.number().int(),
  unread: z.number().int(),
  byCategory: z.array(notificationCategoryCountSchema),
  /** Notifications received per day over the last 30 days (one decimal) — the "zéro spam" card's figure. */
  averagePerDay: z.number(),
});
export type NotificationCountsResponse = z.infer<typeof notificationCountsResponseSchema>;

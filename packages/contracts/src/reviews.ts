import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema, paginationQuerySchema } from "./common.js";

/**
 * Shop reviews. Only the customer of a COLLECTED order can review that
 * order's shop — one review per order, editable for `editableDays` after it
 * was first written (not once the platform team hid it). A shop's rating is
 * the average of its PUBLISHED reviews.
 */
export const REVIEW_RULES = {
  minRating: 1,
  maxRating: 5,
  commentMaxLength: 1000,
  replyMaxLength: 1000,
  editableDays: 30,
} as const;

export const reviewStatusSchema = z.enum(["PUBLISHED", "HIDDEN"]);
export type ReviewStatusDto = z.infer<typeof reviewStatusSchema>;

/** `POST /orders/:orderId/review` — creates or updates the caller's review of that order. */
export const reviewRequestSchema = z.object({
  rating: z.number().int().min(REVIEW_RULES.minRating, "Choisissez une note de 1 à 5.").max(REVIEW_RULES.maxRating, "Choisissez une note de 1 à 5."),
  comment: z
    .string()
    .trim()
    .max(REVIEW_RULES.commentMaxLength, `${REVIEW_RULES.commentMaxLength} caractères maximum.`)
    .nullish()
    .transform((value) => (value ? value : null)),
});
export type ReviewRequest = z.input<typeof reviewRequestSchema>;

/** The shop's answer, shown under the review. */
export const merchantReplyDtoSchema = z.object({ text: z.string(), repliedAtIso: isoTimestampSchema });

export const myReviewSchema = z.object({
  id: z.string(),
  rating: z.number().int(),
  comment: z.string().nullable(),
  status: reviewStatusSchema,
  createdAtIso: isoTimestampSchema,
  updatedAtIso: isoTimestampSchema,
  /** Still inside the edit window and not hidden. */
  canEdit: z.boolean(),
  merchantReply: merchantReplyDtoSchema.nullable(),
});
export type MyReviewDto = z.infer<typeof myReviewSchema>;

/** `GET /orders/:orderId/review` — whether the order can be reviewed, and the review if there is one. */
export const orderReviewResponseSchema = z.object({
  /** True once the order was collected (COMPLETED). */
  canReview: z.boolean(),
  shopName: z.string(),
  review: myReviewSchema.nullable(),
});
export type OrderReviewResponse = z.infer<typeof orderReviewResponseSchema>;

/** A review as anyone sees it on the shop page: first name + initial only. */
export const publicReviewSchema = z.object({
  id: z.string(),
  /** "Jane D." — "Client 42 Markets" for a deleted account. */
  authorName: z.string(),
  rating: z.number().int(),
  comment: z.string().nullable(),
  createdAtIso: isoTimestampSchema,
  merchantReply: merchantReplyDtoSchema.nullable(),
});
export type PublicReviewDto = z.infer<typeof publicReviewSchema>;

export const reviewsPageQuerySchema = paginationQuerySchema(5);

/** `GET /shops/:slug/reviews` — newest first, PUBLISHED only. */
export const shopReviewsPageResponseSchema = pageMetaSchema.extend({
  rating: z.number(),
  reviewCount: z.number().int(),
  reviews: z.array(publicReviewSchema),
});
export type ShopReviewsPageResponse = z.infer<typeof shopReviewsPageResponseSchema>;

/** The back-office's view: the order it came from, and whether it is visible. */
export const merchantReviewSchema = publicReviewSchema.extend({
  orderReference: z.string(),
  status: reviewStatusSchema,
});
export type MerchantReviewDto = z.infer<typeof merchantReviewSchema>;

export const merchantReviewsPageResponseSchema = pageMetaSchema.extend({
  rating: z.number(),
  reviewCount: z.number().int(),
  /** Published reviews still waiting for the shop's answer. */
  unansweredCount: z.number().int(),
  reviews: z.array(merchantReviewSchema),
});
export type MerchantReviewsPageResponse = z.infer<typeof merchantReviewsPageResponseSchema>;

/** `POST merchant/shops/:shopId/reviews/:reviewId/reply` — once per review. */
export const merchantReplyRequestSchema = z.object({
  reply: z.string().trim().min(1, "Écrivez une réponse.").max(REVIEW_RULES.replyMaxLength, `${REVIEW_RULES.replyMaxLength} caractères maximum.`),
});
export type MerchantReplyRequest = z.infer<typeof merchantReplyRequestSchema>;

export const adminReviewSchema = merchantReviewSchema.extend({
  shop: z.object({ slug: z.string(), name: z.string() }),
});
export type AdminReviewDto = z.infer<typeof adminReviewSchema>;

export const adminReviewsQuerySchema = paginationQuerySchema(20).extend({
  status: reviewStatusSchema.optional(),
});
export type AdminReviewsQuery = z.infer<typeof adminReviewsQuerySchema>;

export const adminReviewsPageResponseSchema = pageMetaSchema.extend({
  reviews: z.array(adminReviewSchema),
});
export type AdminReviewsPageResponse = z.infer<typeof adminReviewsPageResponseSchema>;

/** `PATCH admin/reviews/:id` — moderation: hide (kept for the record) or publish again. */
export const updateReviewStatusSchema = z.object({ status: reviewStatusSchema });
export type UpdateReviewStatusRequest = z.infer<typeof updateReviewStatusSchema>;

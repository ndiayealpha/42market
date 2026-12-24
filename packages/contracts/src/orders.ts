import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema } from "./common.js";
import { cartLineSchema, mediaSchema } from "./cart.js";
import { paymentStatusSchema } from "./payments.js";

export const pickupSlotRequestSchema = z.union([
  z.object({ kind: z.literal("window"), startIso: z.string(), endIso: z.string() }),
  z.object({ kind: z.literal("express") }),
]);
export type PickupSlotRequest = z.infer<typeof pickupSlotRequestSchema>;

/**
 * `lines` keep the cart's own shape for compatibility, but the API only
 * trusts `productId` + `quantity` from them: name, price and labels are
 * re-read from the `products` table (a client can't set its own price), and
 * `storeName` from the shop itself.
 */
export const placeOrderRequestSchema = z.object({
  storeSlug: z.string().min(1),
  storeName: z.string().min(1),
  note: z.string().trim().max(500).optional(),
  // Not `.min(1)` — an empty cart is a business-logic error (its own
  // `EMPTY_CART` code, see OrdersService), not a shape-validation error.
  lines: z.array(cartLineSchema),
  slot: pickupSlotRequestSchema,
  paymentMethod: z.enum(["online", "onsite"]),
  /** One random key per checkout attempt: sending it again returns the order already placed (double click, retry). */
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});
export type PlaceOrderRequest = z.infer<typeof placeOrderRequestSchema>;

export const orderActorSchema = z.enum(["CUSTOMER", "MERCHANT", "SYSTEM"]);
export type OrderActorDto = z.infer<typeof orderActorSchema>;

/** AWAITING_PAYMENT: card payment started, not authorized yet (the shop doesn't see the order). */
export const orderStatusSchema = z.enum(["AWAITING_PAYMENT", "PREPARING", "READY", "COMPLETED", "CANCELLED"]);
export type OrderStatusDto = z.infer<typeof orderStatusSchema>;

export const orderItemDtoSchema = z.object({
  id: z.string(),
  /** Null once the product has been removed from the catalog (the line keeps its snapshot). */
  productId: z.string().nullable(),
  name: z.string(),
  packagingLabel: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  image: mediaSchema.nullable(),
  accrocheLabel: z.string().optional(),
  /** False when the shop marked it missing — not handed over, not charged. */
  isAvailable: z.boolean(),
});

/**
 * Doesn't carry the store's display content (address, hours…): the
 * frontend joins it from `GET /shops/:slug` by `storeSlug`.
 */
export const orderDtoSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: orderStatusSchema,
  storeSlug: z.string(),
  storeName: z.string(),
  isExpress: z.boolean(),
  /** Set when the shop refused the order (status CANCELLED). */
  refusalReason: z.enum(["PRODUITS_MANQUANTS", "RUPTURE_STOCK", "BOUTIQUE_FERMEE"]).nullable(),
  /** Who cancelled it (status CANCELLED): the shop (refusal), the customer, or SYSTEM (expired uncollected). */
  cancelledBy: orderActorSchema.nullable(),
  /** The customer may still cancel: the shop hasn't accepted it yet. */
  canCancel: z.boolean(),
  /** When the shop accepted it; null while it waits for the shop's answer. */
  acceptedAtIso: isoTimestampSchema.nullable(),
  /** While not accepted: past this instant, the order is cancelled. */
  acceptanceDeadlineIso: isoTimestampSchema.nullable(),
  /** Cancelled because the shop didn't accept it in time (cancelledBy SYSTEM). */
  acceptanceExpired: z.boolean(),
  pickupStartIso: isoTimestampSchema,
  pickupEndIso: isoTimestampSchema,
  vatRatePercent: z.number(),
  paymentMethod: z.enum(["ONLINE", "ONSITE"]),
  isPaid: z.boolean(),
  /** Card payments only ("NONE" when paying at the counter). */
  paymentStatus: paymentStatusSchema,
  /** Held on the card at checkout (euros); null for on-site payment. */
  authorizedAmount: z.number().nullable(),
  /** Charged at pickup (euros) — the available items only. */
  capturedAmount: z.number().nullable(),
  qrToken: z.string(),
  pin: z.string(),
  preparerFirstName: z.string().nullable(),
  items: z.array(orderItemDtoSchema),
  createdAtIso: isoTimestampSchema,
  updatedAtIso: isoTimestampSchema,
});
export type OrderDto = z.infer<typeof orderDtoSchema>;

/** `POST /orders` — for a card payment, `checkoutUrl` is the Stripe page to send the customer to. */
export const placeOrderResponseSchema = orderDtoSchema.extend({ checkoutUrl: z.string().nullable() });
export type PlaceOrderResponse = z.infer<typeof placeOrderResponseSchema>;

export const orderHistoryEntryDtoSchema = z.object({
  id: z.string(),
  reference: z.string(),
  dateIso: isoTimestampSchema,
  storeName: z.string(),
  isExpress: z.boolean(),
  /** What the customer pays: unavailable items excluded. */
  amount: z.number(),
  status: orderStatusSchema,
  /** The receipt exists only once the order is paid. */
  isPaid: z.boolean(),
  /** The customer already reviewed it (one review per collected order). */
  hasReview: z.boolean(),
});
export type OrderHistoryEntryDto = z.infer<typeof orderHistoryEntryDtoSchema>;

/** `GET /orders?cursor=&limit=` — newest first. */
export const orderHistoryPageResponseSchema = pageMetaSchema.extend({
  orders: z.array(orderHistoryEntryDtoSchema),
});
export type OrderHistoryPageResponse = z.infer<typeof orderHistoryPageResponseSchema>;

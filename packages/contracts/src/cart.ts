import { z } from "zod";

/** Mirrors apps/web's `Media` (domain/store-merchandising.ts) verbatim. */
export const mediaSchema = z.object({
  src: z.string().optional(),
  alt: z.string(),
});

/** Mirrors apps/web's `CartLine` (domain/cart.ts) verbatim — the Cart's `lines` JSON column holds an array of exactly this shape. */
export const cartLineSchema = z.object({
  id: z.string(),
  productId: z.string(),
  name: z.string(),
  packagingLabel: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  image: mediaSchema,
  accrocheLabel: z.string().optional(),
});
export type CartLineDto = z.infer<typeof cartLineSchema>;

export const cartResponseSchema = z.object({
  storeSlug: z.string().nullable(),
  storeName: z.string().nullable(),
  lines: z.array(cartLineSchema),
});
export type CartResponse = z.infer<typeof cartResponseSchema>;

export const replaceCartRequestSchema = z.object({
  storeSlug: z.string().nullable(),
  storeName: z.string().nullable(),
  lines: z.array(cartLineSchema),
});
export type ReplaceCartRequest = z.infer<typeof replaceCartRequestSchema>;

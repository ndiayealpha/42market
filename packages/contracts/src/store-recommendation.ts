import { z } from "zod";

import { isoTimestampSchema } from "./common.js";

/** What the recommended épicerie sells — the visitor ticks one or several (form options, not shop data). */
export const storeRecommendationSpecialtySchema = z.enum([
  "afrique-ouest",
  "afrique-centrale",
  "maghreb-orient",
  "antilles-creole",
  "asie-monde",
  "frais-boucherie",
  "epices-vrac",
  "traiteur",
]);
export type StoreRecommendationSpecialtyDto = z.infer<typeof storeRecommendationSpecialtySchema>;

/** `POST /store-recommendations` — the public "Recommander une épicerie de quartier" form (no account needed). */
export const storeRecommendationSchema = z
  .object({
    shopName: z.string().trim().min(2).max(120),
    /** Quartier or commune, free text (the recommended shop may be outside the known neighborhoods). */
    area: z.string().trim().min(2).max(120),
    address: z.string().trim().max(200).optional(),
    specialties: z.array(storeRecommendationSpecialtySchema).max(8).default([]),
    reason: z.string().trim().max(2000).optional(),
    /** The shop's phone number or Instagram handle, if the visitor knows it. */
    shopContact: z.string().trim().max(120).optional(),
    /** The visitor's own address — only needed to be told when the shop joins. */
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)).optional(),
    notifyWhenJoined: z.boolean().default(false),
  })
  .refine((input) => !input.notifyWhenJoined || Boolean(input.email), {
    message: "Indiquez votre email pour être prévenu.",
    path: ["email"],
  });
export type StoreRecommendationInput = z.input<typeof storeRecommendationSchema>;
export type StoreRecommendationParsed = z.output<typeof storeRecommendationSchema>;

export const storeRecommendationResponseSchema = z.object({
  id: z.string(),
  createdAtIso: isoTimestampSchema,
});
export type StoreRecommendationResponse = z.infer<typeof storeRecommendationResponseSchema>;

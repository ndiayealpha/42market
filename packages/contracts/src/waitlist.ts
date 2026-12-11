import { z } from "zod";

import { latitudeSchema, longitudeSchema } from "./geo.js";

export const waitlistRoleSchema = z.enum(["CUSTOMER", "MERCHANT"]);
export type WaitlistRoleDto = z.infer<typeof waitlistRoleSchema>;

export const joinWaitlistSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(254),
  postalCode: z.string().trim().regex(/^\d{5}$/, "Code postal à 5 chiffres."),
  city: z.string().trim().min(1).max(120),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  role: waitlistRoleSchema,
  /** The consent box must be ticked. */
  consent: z.literal(true, { message: "Cochez la case pour être prévenu." }),
});
export type JoinWaitlistRequest = z.infer<typeof joinWaitlistSchema>;

export const waitlistTokenSchema = z.object({ token: z.string().min(16).max(200) });
export type WaitlistTokenRequest = z.infer<typeof waitlistTokenSchema>;

// ── Admin ────────────────────────────────────────────────────────────────────

/** Confirmed, still-subscribed requests of one postal code. */
export const adminWaitlistAreaSchema = z.object({
  postalCode: z.string(),
  city: z.string(),
  customers: z.number().int(),
  merchants: z.number().int(),
  latestAtIso: z.string(),
});
export type AdminWaitlistAreaDto = z.infer<typeof adminWaitlistAreaSchema>;

export const adminWaitlistResponseSchema = z.object({
  areas: z.array(adminWaitlistAreaSchema),
  /** Waiting for the person to open the confirmation link (not counted above). */
  unconfirmedCount: z.number().int(),
});
export type AdminWaitlistResponse = z.infer<typeof adminWaitlistResponseSchema>;

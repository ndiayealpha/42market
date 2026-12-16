import { z } from "zod";

import { isoTimestampSchema } from "./common.js";

/** Footer "Newsletter Bons Plans" sign-up — consent is the explicit click on "S'inscrire". */
export const newsletterSubscribeSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Adresse e-mail invalide.").max(254)),
  source: z.enum(["footer"]).default("footer"),
});
export type NewsletterSubscribeRequest = z.input<typeof newsletterSubscribeSchema>;

/** Same answer whether the address was new or already subscribed — never reveals who is on the list. */
export const newsletterSubscribeResponseSchema = z.object({ subscribed: z.literal(true) });
export type NewsletterSubscribeResponse = z.infer<typeof newsletterSubscribeResponseSchema>;

export const newsletterUnsubscribeSchema = z.object({ token: z.string().trim().min(16).max(128) });
export type NewsletterUnsubscribeRequest = z.infer<typeof newsletterUnsubscribeSchema>;

export const adminNewsletterSubscriberSchema = z.object({
  id: z.string(),
  email: z.string(),
  source: z.string(),
  consentedAtIso: isoTimestampSchema,
  unsubscribedAtIso: isoTimestampSchema.nullable(),
});
export type AdminNewsletterSubscriber = z.infer<typeof adminNewsletterSubscriberSchema>;

export const adminNewsletterResponseSchema = z.object({
  activeCount: z.number().int(),
  unsubscribedCount: z.number().int(),
  subscribers: z.array(adminNewsletterSubscriberSchema),
});
export type AdminNewsletterResponse = z.infer<typeof adminNewsletterResponseSchema>;

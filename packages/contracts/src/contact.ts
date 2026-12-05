import { z } from "zod";

import { isoTimestampSchema } from "./common.js";

/** apps/web's `ContactMotif` vocabulary (lowercase, hyphenated). */
export const contactMotifSchema = z.enum(["panier", "produit-introuvable", "commande", "probleme", "partenariat", "autre"]);
export type ContactMotifDto = z.infer<typeof contactMotifSchema>;

/** Same rule as apps/web's `isValidFrenchPhone` — 06 12 34 56 78, +33 6 12 34 56 78, 0612345678… */
const FRENCH_PHONE_PATTERN = /^(?:\+33[\s.-]?|0)[1-9](?:[\s.-]?\d{2}){4}$/;

/** `POST /contact-requests` — the public "Contactez-nous" form (no account needed). */
export const contactRequestSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(FRENCH_PHONE_PATTERN, "Numéro de téléphone invalide."),
  motif: contactMotifSchema,
  /** The épicerie the message is about, if any — must be an existing shop. */
  storeSlug: z.string().trim().min(1).max(120).optional(),
  message: z.string().trim().min(10).max(5000),
});
export type ContactRequestInput = z.infer<typeof contactRequestSchema>;

export const contactRequestResponseSchema = z.object({
  id: z.string(),
  createdAtIso: isoTimestampSchema,
});
export type ContactRequestResponse = z.infer<typeof contactRequestResponseSchema>;

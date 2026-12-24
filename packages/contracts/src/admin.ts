import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema, paginationQuerySchema } from "./common.js";
import { contactMotifSchema } from "./contact.js";
import { shopStatusSchema } from "./merchant.js";
import { shopReadinessSchema } from "./shops.js";

// ── Shop applications ────────────────────────────────────────────────────────

export const merchantApplicationStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);
export type MerchantApplicationStatusDto = z.infer<typeof merchantApplicationStatusSchema>;

/** One "Ouvrir ma boutique" application, as the platform team reviews it. */
export const adminApplicationSchema = z.object({
  id: z.string(),
  status: merchantApplicationStatusSchema,
  createdAtIso: isoTimestampSchema,
  reviewedAtIso: isoTimestampSchema.nullable(),
  rejectionReason: z.string().nullable(),
  managerName: z.string(),
  email: z.string(),
  phone: z.string(),
  siret: z.string(),
  specialties: z.array(z.string()),
  services: z.array(z.string()),
  estimatedReferenceCount: z.number().int(),
  kbisFileName: z.string(),
  /** False for applications sent before uploads existed (only the file name was kept). */
  hasKbisFile: z.boolean(),
  shop: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    status: shopStatusSchema,
    street: z.string().nullable(),
    postalCode: z.string().nullable(),
    city: z.string(),
    hasLocation: z.boolean(),
  }),
  /** Approved applications only: the shop's "prête à recevoir des commandes" checklist, and whether it is online. */
  readiness: shopReadinessSchema.nullable(),
});
export type AdminApplicationDto = z.infer<typeof adminApplicationSchema>;

/**
 * Approving puts the shop online, so it needs a map position: geocoded from
 * its address (Base Adresse Nationale) unless the team gives one.
 */
export const approveApplicationSchema = z.object({
  latitude: z.number().min(41).max(51.5).optional(),
  longitude: z.number().min(-5.5).max(10).optional(),
});
export type ApproveApplicationRequest = z.infer<typeof approveApplicationSchema>;

export const rejectApplicationSchema = z.object({
  reason: z.string().trim().min(10, "Expliquez le refus en une phrase (au moins 10 caractères).").max(1000),
});
export type RejectApplicationRequest = z.infer<typeof rejectApplicationSchema>;

// ── Shop address changes (move to another postal code) ──────────────────────

export const shopAddressChangeStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
export type ShopAddressChangeStatusDto = z.infer<typeof shopAddressChangeStatusSchema>;

const shopAddressSchema = z.object({ street: z.string().nullable(), postalCode: z.string().nullable(), city: z.string() });

export const adminAddressChangeSchema = z.object({
  id: z.string(),
  status: shopAddressChangeStatusSchema,
  createdAtIso: isoTimestampSchema,
  reviewedAtIso: isoTimestampSchema.nullable(),
  rejectionReason: z.string().nullable(),
  /** Who asked (the merchant's name), null if their account was deleted. */
  requestedByName: z.string().nullable(),
  shop: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
  /** The address customers see today. */
  currentAddress: shopAddressSchema,
  requestedAddress: shopAddressSchema.extend({ postalCode: z.string() }),
});
export type AdminAddressChangeDto = z.infer<typeof adminAddressChangeSchema>;

/** Approving moves the shop on the map: geocoded from the new address unless the team gives coordinates (same rule as an application). */
export const approveAddressChangeSchema = approveApplicationSchema;
export type ApproveAddressChangeRequest = ApproveApplicationRequest;

export const rejectAddressChangeSchema = rejectApplicationSchema;
export type RejectAddressChangeRequest = RejectApplicationRequest;

// ── Contact messages ─────────────────────────────────────────────────────────

export const contactRequestStatusSchema = z.enum(["NEW", "HANDLED"]);

export const adminContactRequestSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: z.string(),
  motif: contactMotifSchema,
  message: z.string(),
  shop: z.object({ slug: z.string(), name: z.string() }).nullable(),
  status: contactRequestStatusSchema,
  createdAtIso: isoTimestampSchema,
  handledAtIso: isoTimestampSchema.nullable(),
});
export type AdminContactRequestDto = z.infer<typeof adminContactRequestSchema>;

export const updateContactRequestSchema = z.object({ status: contactRequestStatusSchema });
export type UpdateContactRequestRequest = z.infer<typeof updateContactRequestSchema>;

export const adminSummarySchema = z.object({
  pendingApplications: z.number().int(),
  pendingAddressChanges: z.number().int(),
  newContactRequests: z.number().int(),
  /** Orders of the last 7 days that went wrong (payment failed, refused, expired, items missing). */
  orderIncidents: z.number().int(),
});
export type AdminSummaryDto = z.infer<typeof adminSummarySchema>;

export const adminContactRequestsQuerySchema = paginationQuerySchema(20).extend({
  status: contactRequestStatusSchema.default("NEW"),
});

export const adminContactRequestsPageResponseSchema = pageMetaSchema.extend({
  requests: z.array(adminContactRequestSchema),
});
export type AdminContactRequestsPageResponse = z.infer<typeof adminContactRequestsPageResponseSchema>;

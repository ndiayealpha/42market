import { z } from "zod";

import { passwordSchema } from "./auth.js";
import { isoTimestampSchema } from "./common.js";

export const notificationPreferencesSchema = z.object({
  emailOnOrderReady: z.boolean(),
  webPushEnabled: z.boolean(),
  terroirNewsletter: z.boolean(),
});
export type NotificationPreferencesDto = z.infer<typeof notificationPreferencesSchema>;

/** The Profil page's settings summary — only real data (no payment/address storage exists, so none is shown). */
export const accountSettingsResponseSchema = z.object({
  email: z.string(),
  phone: z.string().nullable(),
  isPhoneVerified: z.boolean(),
  notificationPreferences: notificationPreferencesSchema,
  /** Last password change; null = never changed since signup. */
  passwordChangedAtIso: isoTimestampSchema.nullable(),
  /** Shops (épiceries) saved as favorites. */
  favoriteStoreCount: z.number().int(),
});
export type AccountSettingsResponse = z.infer<typeof accountSettingsResponseSchema>;

export const updateNotificationPreferencesRequestSchema = notificationPreferencesSchema;
export type UpdateNotificationPreferencesRequest = z.infer<typeof updateNotificationPreferencesRequestSchema>;

/** `GET /account/profile` — everything the Profil page shows, computed from the user's real data. */
export const accountProfileResponseSchema = z.object({
  memberSinceIso: isoTimestampSchema,
  isVerified: z.boolean(),
  stats: z.object({
    ordersCount: z.number().int(),
    favoritesCount: z.number().int(),
    /** 1 point per euro of collected (COMPLETED) orders. */
    loyaltyPoints: z.number().int(),
  }),
  /** Distinct origins of the products this user has ordered ("Côte d'Ivoire", "Ghana"…). */
  orderedOrigins: z.array(z.string()),
  /** The shop the user orders from most (ties → most recent), with today's pickup window; null before a first order. */
  referenceStore: z
    .object({
      slug: z.string(),
      name: z.string(),
      address: z.string(),
      pickupStartIso: isoTimestampSchema.nullable(),
      pickupEndIso: isoTimestampSchema.nullable(),
    })
    .nullable(),
});
export type AccountProfileResponse = z.infer<typeof accountProfileResponseSchema>;

// ── Personal information ─────────────────────────────────────────────────────

/** Same rule as apps/web's `isValidFrenchPhone` (and the contact form). */
const FRENCH_PHONE_PATTERN = /^(?:\+33[\s.-]?|0)[1-9](?:[\s.-]?\d{2}){4}$/;

/** `GET /account/personal-info` — what the "Informations personnelles" form edits. */
export const personalInfoSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  /** Read-only here: changing it needs a new verification (not offered yet). */
  email: z.string(),
  phone: z.string().nullable(),
  newsletterOptIn: z.boolean(),
});
export type PersonalInfoDto = z.infer<typeof personalInfoSchema>;

export const updatePersonalInfoSchema = z.object({
  firstName: z.string().trim().min(1, "Indiquez votre prénom.").max(50),
  lastName: z.string().trim().min(1, "Indiquez votre nom.").max(50),
  /** Null / empty = remove it. */
  phone: z
    .string()
    .trim()
    .transform((value) => value || null)
    .pipe(z.string().regex(FRENCH_PHONE_PATTERN, "Numéro de téléphone invalide.").nullable())
    .nullable(),
  newsletterOptIn: z.boolean(),
});
export type UpdatePersonalInfoRequest = z.input<typeof updatePersonalInfoSchema>;

// ── Password & account deletion ──────────────────────────────────────────────

export const changePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1, "Indiquez votre mot de passe actuel."),
  newPassword: passwordSchema,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

/**
 * Every other session is signed out; the caller's own session continues on
 * this fresh refresh token (apps/web swaps its cookie).
 */
export const changePasswordResponseSchema = z.object({ refreshToken: z.string() });
export type ChangePasswordResponse = z.infer<typeof changePasswordResponseSchema>;

/** RGPD erasure — the password is asked again, so a borrowed open session can't do it. */
export const deleteAccountRequestSchema = z.object({
  password: z.string().min(1, "Indiquez votre mot de passe."),
});
export type DeleteAccountRequest = z.infer<typeof deleteAccountRequestSchema>;

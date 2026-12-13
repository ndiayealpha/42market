import { z } from "zod";

/**
 * Backend DTO contracts for `apps/api`'s `/api/v1/auth/*` routes. Distinct
 * from apps/web's own `features/auth/schemas/*` (client-side UX validation,
 * e.g. per-country phone length) — this is the server's request/response
 * source of truth, validated with a ZodValidationPipe at the controller boundary.
 */

// Same 4 rules as apps/web/src/features/auth/schemas/password.rules.ts —
// keep both in sync by hand (one's a Zod schema, the other a UI rule list;
// no practical way to share the single regex across a browser bundle and
// this package without constraining either).
export const passwordSchema = z
  .string()
  .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
  .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une majuscule.")
  .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre.")
  .regex(/[^A-Za-z0-9]/, "Le mot de passe doit contenir au moins un caractère spécial.");

export const emailSchema = z.string().trim().min(1).email().toLowerCase();

/** Matches apps/web's `signupFieldErrorSchema` — the shape `useSignupForm` already maps onto RHF fields. */
export const fieldErrorSchema = z.object({
  field: z.enum(["firstName", "lastName", "email", "phone", "password", "acceptTerms"]),
  message: z.string(),
});
export type FieldError = z.infer<typeof fieldErrorSchema>;

export const authUserDtoSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  role: z.enum(["CUSTOMER", "MERCHANT", "ADMIN"]),
  emailVerified: z.boolean(),
});
export type AuthUserDto = z.infer<typeof authUserDtoSchema>;

export const registerRequestSchema = z.object({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  email: emailSchema,
  password: passwordSchema,
  phoneCountryCode: z.string().trim().min(1).optional(),
  phoneNumber: z.string().trim().min(1).optional(),
  newsletterOptIn: z.boolean().default(false),
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const registerResponseSchema = z.object({
  user: authUserDtoSchema,
});

export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const loginResponseSchema = z.object({
  user: authUserDtoSchema,
  refreshToken: z.string(),
});

export const verifyEmailQuerySchema = z.object({
  token: z.string().min(1),
});
export type VerifyEmailQuery = z.infer<typeof verifyEmailQuerySchema>;

export const resendVerificationRequestSchema = z.object({
  email: emailSchema,
});
export type ResendVerificationRequest = z.infer<typeof resendVerificationRequestSchema>;

export const refreshRequestSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshRequest = z.infer<typeof refreshRequestSchema>;

export const refreshResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number().int().positive(),
});

export const logoutRequestSchema = z.object({
  refreshToken: z.string().min(1),
});
export type LogoutRequest = z.infer<typeof logoutRequestSchema>;

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

export const resetPasswordRequestSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

// --- Google sign-in (OpenID Connect, authorization code + PKCE) ---
// apps/web generates state/nonce/PKCE verifier and keeps them in a signed,
// short-lived cookie; the API holds the Google client secret and verifies
// the id_token. The redirect URI is fixed server-side from FRONTEND_URL.

/** Which external sign-ins are configured on this server. */
export const oauthProvidersResponseSchema = z.object({
  google: z.boolean(),
});
export type OAuthProvidersResponse = z.infer<typeof oauthProvidersResponseSchema>;

/** base64url, 32+ random bytes encoded (43 chars) — state, nonce, S256 challenge. */
const oauthRandomSchema = z.string().regex(/^[A-Za-z0-9_-]{43,128}$/);

export const googleAuthorizeRequestSchema = z.object({
  state: oauthRandomSchema,
  nonce: oauthRandomSchema,
  codeChallenge: oauthRandomSchema,
});
export type GoogleAuthorizeRequest = z.infer<typeof googleAuthorizeRequestSchema>;

export const googleAuthorizeResponseSchema = z.object({
  url: z.string().url(),
});

export const googleCallbackRequestSchema = z.object({
  code: z.string().min(1).max(2048),
  /** RFC 7636: 43–128 chars of [A-Za-z0-9-._~]. */
  codeVerifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
  nonce: oauthRandomSchema,
});
export type GoogleCallbackRequest = z.infer<typeof googleCallbackRequestSchema>;

export const googleCallbackResponseSchema = loginResponseSchema.extend({
  /** True when this sign-in created the account. */
  isNewUser: z.boolean(),
});
export type GoogleCallbackResponse = z.infer<typeof googleCallbackResponseSchema>;

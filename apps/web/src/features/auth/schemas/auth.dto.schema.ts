import {
  authUserDtoSchema,
  loginResponseSchema as contractLoginResponseSchema,
  fieldErrorSchema,
  registerResponseSchema as contractRegisterResponseSchema,
} from "@42markets/contracts";
import { z } from "zod";

/**
 * Schemas for what the server sends back. `auth.api.ts` parses every
 * response through these with `safeParse`, so a server contract change
 * surfaces as a typed error instead of a silent `any`. apps/api's payloads
 * come straight from @42markets/contracts; only the `{success, data}`
 * envelope (added by the API's interceptor) is described here.
 */
export const countryDtoSchema = z.object({
  code: z.string().length(2),
  name: z.string(),
  dialCode: z.string(),
  flag: z.string(),
  nationalNumberLength: z.number().int().positive(),
});

export const countriesResponseSchema = z.array(countryDtoSchema);

export const signupUserDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

export const signupResponseSchema = z.object({
  user: signupUserDtoSchema,
  /** False when the account must be activated from the e-mail first (production). */
  emailVerified: z.boolean(),
});

/** Shape of a field-level error the server can send back (e.g. "email already used") — apps/api's own `fieldErrorSchema`. */
export const signupFieldErrorSchema = fieldErrorSchema;

export const signupErrorResponseSchema = z.object({
  message: z.string(),
  fieldErrors: z.array(signupFieldErrorSchema).optional(),
});

/** apps/api's `AuthUserDto` — role comes back uppercase, mapped to the app's lowercase `UserRole` in auth-provider.ts. */
export const authApiUserDtoSchema = authUserDtoSchema;

/** apps/api's `POST /api/v1/auth/login` success envelope (`{success, message, data}`). */
export const loginResponseSchema = z.object({
  success: z.literal(true),
  data: contractLoginResponseSchema,
});

/** apps/api's error envelope (`{success: false, message, code, fieldErrors?}`), shared by every `/auth/*` route. */
export const authApiErrorResponseSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  code: z.string(),
  fieldErrors: z.array(signupFieldErrorSchema).optional(),
});

/** apps/api's `POST /api/v1/auth/register` success envelope. */
export const registerResponseSchema = z.object({
  success: z.literal(true),
  data: contractRegisterResponseSchema,
});

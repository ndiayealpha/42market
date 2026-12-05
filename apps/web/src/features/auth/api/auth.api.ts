import { countriesResponseSchema, signupResponseSchema } from "../schemas/auth.dto.schema";
import { COUNTRIES } from "../schemas/countries.data";
import type { CountriesResponse, SignupFieldError, SignupFormValues, SignupResponse } from "../types/auth.types";

/** Thrown by `AuthApi.signup` on any failure — field-level or global. */
export class SignupApiError extends Error {
  fieldErrors?: SignupFieldError[];

  constructor(message: string, fieldErrors?: SignupFieldError[]) {
    super(message);
    this.name = "SignupApiError";
    this.fieldErrors = fieldErrors;
  }
}

/**
 * The one seam `useSignupMutation`/`useCountriesQuery` depend on (never
 * on this module directly) — see `AuthApiProvider`. Pure transport: no
 * React, no form state, no Zustand.
 */
export interface AuthApi {
  signup: (payload: SignupFormValues) => Promise<SignupResponse>;
  getCountries: () => Promise<CountriesResponse>;
}

/**
 * Real implementation — a plain `fetch` to this app's own
 * `/api/auth/register` route (not the backend directly: that call needs to
 * run server-side, see that route's own comment), parsed through the exact
 * same Zod `safeParse` boundary the mock below also produces.
 */
export const authApi: AuthApi = {
  async signup(payload) {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: payload.firstName,
        lastName: payload.lastName,
        email: payload.email,
        password: payload.password,
      }),
    });
    const json: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        json && typeof json === "object" && "message" in json && typeof json.message === "string"
          ? json.message
          : "Une erreur est survenue.";
      throw new SignupApiError(message, [{ field: "email", message }]);
    }

    const parsed = signupResponseSchema.safeParse(json);
    if (!parsed.success) {
      throw new SignupApiError("Réponse du serveur invalide.");
    }
    return parsed.data;
  },

  async getCountries() {
    const parsed = countriesResponseSchema.safeParse(COUNTRIES);
    if (!parsed.success) {
      throw new SignupApiError("Liste des pays invalide.");
    }
    return parsed.data;
  },
};

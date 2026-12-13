import {
  type GoogleAuthorizeRequest,
  type GoogleCallbackRequest,
  googleAuthorizeResponseSchema,
  googleCallbackResponseSchema,
  oauthProvidersResponseSchema,
} from "@42markets/contracts";

import {
  authApiErrorResponseSchema,
  loginResponseSchema,
  registerResponseSchema,
} from "../schemas/auth.dto.schema";
import type { AuthResult, Credentials, SessionUser, UserRole } from "../types/session.types";
import { setRefreshTokenCookie } from "./backend-session";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";

/**
 * Real backend integration — this file is the seam the `TODO(real-backend)`
 * comment (previously here) pointed at. Server-only (uses `fetch` directly,
 * no React), called from Server Actions (`auth.actions.ts`) and `auth.api.ts`,
 * never from the browser — so the backend is never reachable cross-origin
 * and its own CORS/cookies are irrelevant here (see apps/api's main.ts).
 */
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

function mapRole(role: "CUSTOMER" | "MERCHANT" | "ADMIN"): UserRole {
  if (role === "MERCHANT") return "merchant";
  if (role === "ADMIN") return "admin";
  return "customer";
}

async function readErrorMessage(response: Response): Promise<string> {
  const json: unknown = await response.json().catch(() => null);
  const parsed = authApiErrorResponseSchema.safeParse(json);
  return parsed.success ? parsed.data.message : "Impossible de contacter le serveur. Réessayez.";
}

const UNREACHABLE_ERROR = "Impossible de contacter le serveur. Réessayez.";

export const authProvider = {
  async authenticate({ email, password }: Credentials): Promise<AuthResult> {
    const response = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    }).catch(() => null);

    if (!response) {
      return { error: UNREACHABLE_ERROR };
    }
    if (!response.ok) {
      return { error: await readErrorMessage(response) };
    }

    const parsed = loginResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      return { error: "Réponse du serveur invalide." };
    }

    const { user, refreshToken } = parsed.data.data;
    await setRefreshTokenCookie(refreshToken);

    return {
      user: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
        role: mapRole(user.role),
      },
    };
  },

  /** Which external sign-ins the API has configured — none when it can't be reached. */
  async oauthProviders(): Promise<{ google: boolean }> {
    const response = await fetch(`${BACKEND_URL}/api/v1/auth/oauth/providers`, { cache: "no-store" }).catch(() => null);
    const json: unknown = response?.ok ? await response.json().catch(() => null) : null;
    const parsed = oauthProvidersResponseSchema.safeParse((json as { data?: unknown } | null)?.data);
    return parsed.success ? parsed.data : { google: false };
  },

  /** Google's authorization URL for these state/nonce/PKCE values, or null when Google sign-in is off or the API unreachable. */
  async googleAuthorizationUrl(input: GoogleAuthorizeRequest): Promise<string | null> {
    const response = await fetch(`${BACKEND_URL}/api/v1/auth/oauth/google/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
      body: JSON.stringify(input),
      cache: "no-store",
    }).catch(() => null);
    const json: unknown = response?.ok ? await response.json().catch(() => null) : null;
    const parsed = googleAuthorizeResponseSchema.safeParse((json as { data?: unknown } | null)?.data);
    return parsed.success ? parsed.data.url : null;
  },

  /**
   * Finishes a Google sign-in: the API exchanges the code and signs the
   * person in (creating or linking the account). On success the refresh
   * token cookie is set, like `authenticate`. Errors come back as the API's
   * code (`GOOGLE_EMAIL_NOT_VERIFIED`…), which the login page explains.
   */
  async authenticateWithGoogle(input: GoogleCallbackRequest): Promise<{ user: SessionUser } | { error: string }> {
    const response = await fetch(`${BACKEND_URL}/api/v1/auth/oauth/google/callback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
      body: JSON.stringify(input),
      cache: "no-store",
    }).catch(() => null);

    if (!response) return { error: "GOOGLE_FAILED" };
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const parsedError = authApiErrorResponseSchema.safeParse(json);
      return { error: parsedError.success ? parsedError.data.code : "GOOGLE_FAILED" };
    }

    const parsed = googleCallbackResponseSchema.safeParse((json as { data?: unknown } | null)?.data);
    if (!parsed.success) return { error: "GOOGLE_FAILED" };

    const { user, refreshToken } = parsed.data;
    await setRefreshTokenCookie(refreshToken);
    return {
      user: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
        role: mapRole(user.role),
      },
    };
  },

  /**
   * Unused today — nothing in the app calls this (the active session is
   * read from the signed `42m_session` cookie, see `session.ts`/`dal.ts`,
   * never re-fetched by id). The real backend also has no "get any user by
   * id" endpoint (an IDOR risk, deliberately not built) to back a real
   * implementation with. Kept only so this module's exported shape doesn't
   * change for whoever still imports it.
   */
  async findById(): Promise<SessionUser | null> {
    return null;
  },

  async register(input: RegisterInput): Promise<RegisterResult> {
    const response = await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await clientIpHeaders()) },
      body: JSON.stringify({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        password: input.password,
      }),
      cache: "no-store",
    }).catch(() => null);

    if (!response) {
      return { error: "UNREACHABLE", message: UNREACHABLE_ERROR };
    }
    if (!response.ok) {
      const json: unknown = await response.json().catch(() => null);
      const parsed = authApiErrorResponseSchema.safeParse(json);
      return {
        error: parsed.success ? parsed.data.code : "ERROR",
        message: parsed.success ? parsed.data.message : "Impossible de contacter le serveur. Réessayez.",
      };
    }

    const parsed = registerResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      return { error: "INVALID_RESPONSE", message: "Réponse du serveur invalide." };
    }

    const { user } = parsed.data.data;
    return {
      user: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
        role: mapRole(user.role),
      },
      emailVerified: user.emailVerified,
    };
  },
};

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

/** `emailVerified` false: the account stays locked until the link sent by e-mail is opened. */
export type RegisterResult = { user: SessionUser; emailVerified: boolean } | { error: string; message: string };

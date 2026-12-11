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
    };
  },
};

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type RegisterResult = { user: SessionUser } | { error: string; message: string };

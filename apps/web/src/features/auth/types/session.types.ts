export type UserRole = "customer" | "merchant" | "admin";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  /** Platform role only — the merchant back-office is gated by shop membership, not by this (see `verifyMerchantSession`). */
  role: UserRole;
}

export interface Credentials {
  email: string;
  password: string;
}

export type AuthResult = { user: SessionUser } | { error: string };

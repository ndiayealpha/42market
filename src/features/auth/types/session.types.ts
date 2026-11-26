export type UserRole = "customer" | "merchant";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  /** Gates the merchant back-office (`/commercant`) — see `verifyMerchantSession`. Defaults to "customer" for every pre-existing account. */
  role: UserRole;
}

export interface Credentials {
  email: string;
  password: string;
}

export type AuthResult = { user: SessionUser } | { error: string };

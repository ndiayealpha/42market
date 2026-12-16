"use client";

import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";

import type { Credentials, SessionUser } from "@/src/features/auth/types/session.types";
// Type-only: importing the concrete `defaultAuthClient` here would pull
// server actions (and their node:crypto/next/headers dependencies) into
// every bundle that renders a SessionProvider, including Storybook's.
// Callers provide the concrete client explicitly (see app/layout.tsx and
// .storybook/preview.tsx).
import type { AuthClient } from "@/src/features/auth/api/auth-client";
import { SESSION_EXPIRED_HEADER } from "@/src/lib/backend/session-expired";
import { buildLoginUrl } from "@/src/lib/routing/routes";

type SessionStatus = "loading" | "authenticated" | "unauthenticated";

interface SessionContextValue {
  user: SessionUser | null;
  status: SessionStatus;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: Credentials, callbackUrl?: string) => void;
  logout: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export interface SessionProviderProps {
  children: ReactNode;
  /** The session resolved server-side for the initial render (or null). */
  initialUser: SessionUser | null;
  /** Storybook/tests only: force a status regardless of `initialUser`. */
  initialStatus?: SessionStatus;
  /** Dependency injection seam — pass the real client in the app, a mock in Storybook/tests. */
  authClient: AuthClient;
}

export function SessionProvider({
  children,
  initialUser,
  initialStatus,
  authClient,
}: SessionProviderProps) {
  const [user, setUser] = useState(initialUser);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const status: SessionStatus =
    initialStatus ?? (isPending ? "loading" : user ? "authenticated" : "unauthenticated");

  // Any of the app's own API calls can find the backend session refused
  // (cookies already cleared server-side): rather than leave the page
  // showing an account it can't act for, ask for a new sign-in and come
  // back to this very page afterwards.
  useEffect(() => {
    if (!user) return;
    const originalFetch = window.fetch;
    let redirecting = false;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const response = await originalFetch(...args);
      if (!redirecting && response.headers.get(SESSION_EXPIRED_HEADER)) {
        redirecting = true;
        setUser(null);
        const { pathname, search, hash } = window.location;
        window.location.assign(buildLoginUrl(`${pathname}${search}${hash}`));
      }
      return response;
    };
    return () => {
      window.fetch = originalFetch;
    };
  }, [user]);

  function login(credentials: Credentials, callbackUrl?: string) {
    setError(null);
    startTransition(async () => {
      // On success this calls redirect() under the hood, which Next.js
      // turns into a client-side navigation from inside this transition.
      const outcome = await authClient.login(credentials, callbackUrl);
      if (outcome?.error) setError(outcome.error);
      else if (outcome?.user) setUser(outcome.user);
    });
  }

  function logout() {
    startTransition(async () => {
      await authClient.logout();
      setUser(null);
    });
  }

  return (
    <SessionContext.Provider
      value={{
        user,
        status,
        isAuthenticated: status === "authenticated",
        isLoading: status === "loading",
        error,
        login,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}

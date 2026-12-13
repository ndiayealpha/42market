import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = new Map<string, string>();

// authProvider.authenticate() calls setRefreshTokenCookie() (backend-session.ts),
// which needs next/headers' request-scoped cookies() — unavailable outside a
// real Next.js request, so it's mocked with a plain in-memory store here.
vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    get: (name: string) => (cookieStore.has(name) ? { value: cookieStore.get(name) } : undefined),
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
}));

const { authProvider } = await import("./auth-provider");

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("authProvider", () => {
  beforeEach(() => {
    cookieStore.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("authenticates a known user and stores the backend's refresh token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            success: true,
            message: "Connexion réussie.",
            data: {
              user: {
                id: "1",
                email: "jane@example.com",
                firstName: "Jane",
                lastName: "Doe",
                role: "CUSTOMER",
                emailVerified: true,
              },
              refreshToken: "opaque-refresh-token",
            },
          },
          200
        )
      )
    );

    const result = await authProvider.authenticate({ email: "jane@example.com", password: "Password123!" });

    expect("user" in result && result.user).toEqual({
      id: "1",
      name: "Jane Doe",
      email: "jane@example.com",
      role: "customer",
    });
    expect(cookieStore.get("42m_rt")).toBe("opaque-refresh-token");
  });

  it("maps MERCHANT/ADMIN backend roles to their lowercase equivalents", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            success: true,
            data: {
              user: {
                id: "3",
                email: "commercant@example.com",
                firstName: "LoirIvoire",
                lastName: "",
                role: "MERCHANT",
                emailVerified: true,
              },
              refreshToken: "token",
            },
          },
          200
        )
      )
    );

    const result = await authProvider.authenticate({ email: "commercant@example.com", password: "Password123!" });
    expect("user" in result && result.user.role).toBe("merchant");
  });

  it("surfaces the backend's error message on invalid credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ success: false, message: "Adresse e-mail ou mot de passe incorrect.", code: "INVALID_CREDENTIALS" }, 401)
      )
    );

    const result = await authProvider.authenticate({ email: "jane@example.com", password: "wrong-password" });
    expect("error" in result && result.error).toBe("Adresse e-mail ou mot de passe incorrect.");
  });

  it("falls back to a generic message when the backend is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("fetch failed");
      })
    );

    const result = await authProvider.authenticate({ email: "jane@example.com", password: "x" });
    expect("error" in result && result.error).toBe("Impossible de contacter le serveur. Réessayez.");
  });

  it("findById always returns null — unused today, no backend endpoint backs it (see its own comment)", async () => {
    await expect(authProvider.findById()).resolves.toBeNull();
  });

  it("register() returns a mapped user on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            success: true,
            data: {
              user: {
                id: "42",
                email: "new@example.com",
                firstName: "New",
                lastName: "User",
                role: "CUSTOMER",
                emailVerified: false,
              },
            },
          },
          201
        )
      )
    );

    const result = await authProvider.register({
      firstName: "New",
      lastName: "User",
      email: "new@example.com",
      password: "Password123!",
    });

    expect("user" in result && result.user).toEqual({
      id: "42",
      name: "New User",
      email: "new@example.com",
      role: "customer",
    });
    expect("emailVerified" in result && result.emailVerified).toBe(false);
  });

  it("register() surfaces EMAIL_TAKEN as a generic error field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          { success: false, message: "Cette adresse e-mail est déjà utilisée.", code: "EMAIL_TAKEN" },
          409
        )
      )
    );

    const result = await authProvider.register({
      firstName: "New",
      lastName: "User",
      email: "jane@example.com",
      password: "Password123!",
    });

    expect("error" in result && result.error).toBe("EMAIL_TAKEN");
    expect("error" in result && result.message).toBe("Cette adresse e-mail est déjà utilisée.");
  });
});

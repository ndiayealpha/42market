import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import type { GoogleIdentityClaims } from "../src/auth/oauth/google-id-token.js";
import { GoogleExchangeError, GoogleOAuthClient } from "../src/auth/oauth/google-oauth.client.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestUsers } from "./helpers/shop-fixture.js";

const PASSWORD = "Password123!";
const RANDOM = "r".repeat(43);
const VERIFIER = "v".repeat(43);

/** Stands in for Google: whatever `next` holds is what the "id_token" said. */
class FakeGoogle {
  configured = true;
  next: GoogleIdentityClaims | Error = new GoogleExchangeError("not set");
  isConfigured() {
    return this.configured;
  }
  authorizationUrl(input: { state: string }) {
    return `https://accounts.google.com/o/oauth2/v2/auth?state=${input.state}`;
  }
  async exchangeCode(): Promise<GoogleIdentityClaims> {
    if (this.next instanceof Error) throw this.next;
    return this.next;
  }
}

/** Google sign-in: account creation, automatic linking on a verified e-mail, and the password-less account rules. */
describe("Google sign-in (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const google = new FakeGoogle();
  const sentEmails: SentEmail[] = [];
  const emails = {
    fresh: "e2e-google-fresh@example.com",
    unverifiedGoogle: "e2e-google-unverified@example.com",
    verified: "e2e-google-verified@example.com",
    squatted: "e2e-google-squatted@example.com",
    mismatch: "e2e-google-mismatch@example.com",
    disabled: "e2e-google-disabled@example.com",
  };

  const claims = (email: string, sub: string, overrides: Partial<GoogleIdentityClaims> = {}): GoogleIdentityClaims => ({
    sub,
    email,
    emailVerified: true,
    givenName: "Awa",
    familyName: "Diop",
    ...overrides,
  });
  const callback = () => request(app.getHttpServer()).post("/api/v1/auth/oauth/google/callback").send({ code: "code", codeVerifier: VERIFIER, nonce: RANDOM });
  const login = (email: string, password = PASSWORD) => request(app.getHttpServer()).post("/api/v1/auth/login").send({ email, password });

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "reset" });
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .overrideProvider(GoogleOAuthClient)
      .useValue(google)
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await deleteTestUsers(prisma, Object.values(emails));
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  beforeEach(() => {
    google.configured = true;
  });

  describe("configuration", () => {
    it("advertises Google only when configured, and refuses to start otherwise", async () => {
      const on = await request(app.getHttpServer()).get("/api/v1/auth/oauth/providers").expect(200);
      expect(on.body.data).toEqual({ google: true });

      google.configured = false;
      const off = await request(app.getHttpServer()).get("/api/v1/auth/oauth/providers").expect(200);
      expect(off.body.data).toEqual({ google: false });
      const authorize = await request(app.getHttpServer()).post("/api/v1/auth/oauth/google/authorize").send({ state: RANDOM, nonce: RANDOM, codeChallenge: RANDOM });
      expect(authorize.status).toBe(404);
      expect(authorize.body.code).toBe("GOOGLE_DISABLED");
    });

    it("builds the authorization URL from well-formed random values only", async () => {
      const ok = await request(app.getHttpServer()).post("/api/v1/auth/oauth/google/authorize").send({ state: RANDOM, nonce: RANDOM, codeChallenge: RANDOM }).expect(200);
      expect(ok.body.data.url).toContain(`state=${RANDOM}`);
      await request(app.getHttpServer()).post("/api/v1/auth/oauth/google/authorize").send({ state: "short", nonce: RANDOM, codeChallenge: RANDOM }).expect(400);
    });

    it("turns a failed Google exchange into a generic error", async () => {
      google.next = new GoogleExchangeError("invalid_grant");
      const response = await callback().expect(400);
      expect(response.body.code).toBe("GOOGLE_EXCHANGE_FAILED");
    });
  });

  describe("new account", () => {
    it("creates a verified, password-less account, then signs the same Google account back in", async () => {
      google.next = claims(emails.fresh, "sub-fresh");
      const first = await callback().expect(200);
      expect(first.body.data.isNewUser).toBe(true);
      expect(first.body.data.user).toMatchObject({ email: emails.fresh, firstName: "Awa", lastName: "Diop", role: "CUSTOMER", emailVerified: true });
      await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: first.body.data.refreshToken }).expect(200);

      const again = await callback().expect(200);
      expect(again.body.data.isNewUser).toBe(false);
      expect(again.body.data.user.id).toBe(first.body.data.user.id);

      const passwordLogin = await login(emails.fresh).expect(401);
      expect(passwordLogin.body.code).toBe("PASSWORD_NOT_SET");
    });

    it("can't change its password or delete itself until one is created, then works with it", async () => {
      google.next = claims(emails.fresh, "sub-fresh");
      const session = await callback().expect(200);
      const minted = await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: session.body.data.refreshToken }).expect(200);
      const bearer = { Authorization: `Bearer ${minted.body.data.accessToken}` };

      const change = await request(app.getHttpServer()).post("/api/v1/account/password").set(bearer).send({ currentPassword: "Whatever1!", newPassword: "NewPassword1!" }).expect(400);
      expect(change.body.code).toBe("PASSWORD_NOT_SET");
      const erase = await request(app.getHttpServer()).delete("/api/v1/account").set(bearer).send({ password: "Whatever1!" }).expect(400);
      expect(erase.body.code).toBe("PASSWORD_NOT_SET");

      // "Mot de passe oublié" creates the first password.
      await request(app.getHttpServer()).post("/api/v1/auth/forgot-password").send({ email: emails.fresh }).expect(200);
      const reset = [...sentEmails].reverse().find((entry) => entry.kind === "reset" && entry.to === emails.fresh);
      await request(app.getHttpServer()).post("/api/v1/auth/reset-password").send({ token: reset?.token, password: PASSWORD }).expect(200);
      await login(emails.fresh).expect(200);
      google.next = claims(emails.fresh, "sub-fresh");
      await callback().expect(200);
    });

    it("refuses an e-mail Google hasn't verified", async () => {
      google.next = claims(emails.unverifiedGoogle, "sub-unverified", { emailVerified: false });
      const response = await callback().expect(403);
      expect(response.body.code).toBe("GOOGLE_EMAIL_NOT_VERIFIED");
      expect(await prisma.client.user.findUnique({ where: { email: emails.unverifiedGoogle } })).toBeNull();
    });
  });

  describe("automatic linking", () => {
    it("links a verified account and keeps its password and sessions", async () => {
      const existing = await registerAndLogin(app, sentEmails, { email: emails.verified, firstName: "Fatou" });
      google.next = claims(emails.verified, "sub-verified");
      const response = await callback().expect(200);
      expect(response.body.data.isNewUser).toBe(false);
      expect(response.body.data.user).toMatchObject({ id: existing.userId, firstName: "Fatou" });

      await login(emails.verified).expect(200);
      await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: existing.refreshToken }).expect(200);
    });

    it("takes over a never-verified account: its password and sessions are dropped", async () => {
      // Someone registered this address without ever proving they own it.
      await request(app.getHttpServer()).post("/api/v1/auth/register").send({ firstName: "Squat", lastName: "Ter", email: emails.squatted, password: PASSWORD }).expect(201);
      const userId = (await prisma.client.user.findUniqueOrThrow({ where: { email: emails.squatted } })).id;

      google.next = claims(emails.squatted, "sub-squatted");
      const response = await callback().expect(200);
      expect(response.body.data.user).toMatchObject({ id: userId, emailVerified: true });

      const passwordLogin = await login(emails.squatted).expect(401);
      expect(passwordLogin.body.code).toBe("PASSWORD_NOT_SET");
      const verifyLink = [...sentEmails].reverse().find((entry) => entry.kind === "verify" && entry.to === emails.squatted);
      const stale = await request(app.getHttpServer()).get("/api/v1/auth/verify-email").query({ token: verifyLink?.token });
      expect(stale.body.code).toBe("TOKEN_ALREADY_USED");
    });

    it("refuses a second, different Google account on the same 42 Markets account", async () => {
      await registerAndLogin(app, sentEmails, { email: emails.mismatch });
      google.next = claims(emails.mismatch, "sub-mismatch-1");
      await callback().expect(200);

      google.next = claims(emails.mismatch, "sub-mismatch-2");
      const response = await callback().expect(409);
      expect(response.body.code).toBe("GOOGLE_ACCOUNT_MISMATCH");
    });

    it("never signs a disabled account in", async () => {
      google.next = claims(emails.disabled, "sub-disabled");
      await callback().expect(200);
      await prisma.client.user.update({ where: { email: emails.disabled }, data: { isActive: false } });

      const response = await callback().expect(403);
      expect(response.body.code).toBe("ACCOUNT_DISABLED");
    });
  });
});

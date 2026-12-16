import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";

interface SentEmail {
  to: string;
  token: string;
  kind: "verify" | "reset";
}

describe("AuthController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];

  const email = "e2e-auth@example.com";
  const password = "Password123!";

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
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    await prisma.client.user.deleteMany({ where: { email } });
  });

  afterAll(async () => {
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  function latestEmail(kind: SentEmail["kind"]): SentEmail {
    const match = [...sentEmails].reverse().find((entry) => entry.kind === kind);
    if (!match) throw new Error(`no ${kind} email was sent`);
    return match;
  }

  it("registers a new account", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send({ firstName: "E2E", lastName: "Test", email, password });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      data: { user: { email, emailVerified: false } },
    });
  });

  it("rejects a duplicate registration", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send({ firstName: "E2E", lastName: "Test", email, password });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, code: "EMAIL_TAKEN" });
  });

  it("refuses login before the email is verified", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("rejects an invalid verification token", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/auth/verify-email").query({ token: "nonsense" });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("TOKEN_INVALID");
  });

  it("verifies the email, then rejects reusing the same token", async () => {
    const { token } = latestEmail("verify");

    const first = await request(app.getHttpServer()).get("/api/v1/auth/verify-email").query({ token });
    expect(first.status).toBe(200);

    const second = await request(app.getHttpServer()).get("/api/v1/auth/verify-email").query({ token });
    expect(second.status).toBe(400);
    expect(second.body.code).toBe("TOKEN_ALREADY_USED");
  });

  it("rejects login with the wrong password", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: "WrongPassword999!" });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe("INVALID_CREDENTIALS");
  });

  it("logs in, refreshes (with rotation), then logs out", async () => {
    const login = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email, password });
    expect(login.status).toBe(200);
    const firstRefreshToken: string = login.body.data.refreshToken;

    const refreshed = await request(app.getHttpServer())
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: firstRefreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toEqual(expect.any(String));
    const rotatedRefreshToken: string = refreshed.body.data.refreshToken;
    expect(rotatedRefreshToken).not.toBe(firstRefreshToken);

    // Within the grace period (see auth.service.ts's refresh()), replaying
    // the just-rotated token still succeeds — apps/web's BFF relies on this
    // to recover when a fast client-side navigation aborts a request after
    // the backend already committed a rotation but before the response's
    // Set-Cookie was applied. It mints yet another rotation, never reusing
    // what the first rotation returned.
    const replayWithinGrace = await request(app.getHttpServer())
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: firstRefreshToken });
    expect(replayWithinGrace.status).toBe(200);
    expect(replayWithinGrace.body.data.refreshToken).not.toBe(rotatedRefreshToken);

    const me = await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(email);

    const loggedOut = await request(app.getHttpServer())
      .post("/api/v1/auth/logout")
      .send({ refreshToken: rotatedRefreshToken });
    expect(loggedOut.status).toBe(200);
  });

  it("rejects a refresh token revoked longer ago than the grace period", async () => {
    const login = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email, password });
    const refreshToken: string = login.body.data.refreshToken;

    await request(app.getHttpServer()).post("/api/v1/auth/logout").send({ refreshToken });

    // Backdate the revocation past the grace window instead of waiting for
    // it in real time — the grace period's whole point is to tolerate a
    // revocation from moments ago, not minutes ago.
    await prisma.client.session.updateMany({
      where: { user: { email } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    });

    const response = await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken });
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("SESSION_INVALID");
  });

  it("recovers a session whose rotation response was lost, but refuses a replay once the successor was used", async () => {
    const refresh = (refreshToken: string) => request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken });
    const backdateRotations = () =>
      prisma.client.session.updateMany({ where: { user: { email }, revokedReason: "ROTATED" }, data: { revokedAt: new Date(Date.now() - 24 * 3_600_000) } });

    const login = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email, password });
    const original: string = login.body.data.refreshToken;
    // Rotated server-side, but say the answer never reached the browser: it keeps `original`.
    const lost: string = (await refresh(original).expect(200)).body.data.refreshToken;
    await backdateRotations();

    // A day later, `original` comes back: its successor was never used → the session carries on.
    const recovered = await refresh(original).expect(200);
    const current: string = recovered.body.data.refreshToken;
    // The never-delivered successor is out of the chain for good.
    await backdateRotations();
    expect((await refresh(lost)).status).toBe(401);

    // Normal life: `current` is used (rotated) — now replaying `original` is a stolen token, not a lost response.
    const next: string = (await refresh(current).expect(200)).body.data.refreshToken;
    await backdateRotations();
    const replay = await refresh(original);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe("SESSION_INVALID");
    await refresh(next).expect(200);
  });

  it("rejects /me without a token", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/auth/me");
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("UNAUTHENTICATED");
  });

  it("resets the password via the forgot-password flow, then revokes existing sessions", async () => {
    const login = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email, password });
    const refreshToken: string = login.body.data.refreshToken;

    const forgot = await request(app.getHttpServer()).post("/api/v1/auth/forgot-password").send({ email });
    expect(forgot.status).toBe(200);

    const { token } = latestEmail("reset");
    const newPassword = "NewPassword456!";

    const reset = await request(app.getHttpServer())
      .post("/api/v1/auth/reset-password")
      .send({ token, password: newPassword });
    expect(reset.status).toBe(200);

    // Resetting the password must revoke every session that predates it.
    const refreshAfterReset = await request(app.getHttpServer())
      .post("/api/v1/auth/refresh")
      .send({ refreshToken });
    expect(refreshAfterReset.status).toBe(401);

    const oldPasswordLogin = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password });
    expect(oldPasswordLogin.status).toBe(401);

    const newPasswordLogin = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: newPassword });
    expect(newPasswordLogin.status).toBe(200);
  });

  it("gives the same generic response for forgot-password on an unknown email (no enumeration)", async () => {
    const known = await request(app.getHttpServer()).post("/api/v1/auth/forgot-password").send({ email });
    const unknown = await request(app.getHttpServer())
      .post("/api/v1/auth/forgot-password")
      .send({ email: "nobody-e2e@example.com" });

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
  });
});

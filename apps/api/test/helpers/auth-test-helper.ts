import type { INestApplication } from "@nestjs/common";
import request from "supertest";

export interface SentEmail {
  to: string;
  token: string;
  kind: "verify" | "reset";
}

/** Shared by every new-domain e2e suite (cart/orders/favorites/notifications/account) — registers, verifies via the captured mail, logs in, and mints an access token, so each suite only needs to override MailerService once. */
export async function registerAndLogin(
  app: INestApplication,
  sentEmails: SentEmail[],
  input: { email: string; firstName?: string; lastName?: string; password?: string }
): Promise<{ userId: string; accessToken: string; refreshToken: string }> {
  const password = input.password ?? "Password123!";

  await request(app.getHttpServer())
    .post("/api/v1/auth/register")
    .send({ firstName: input.firstName ?? "Test", lastName: input.lastName ?? "User", email: input.email, password });

  const verifyEmail = [...sentEmails].reverse().find((entry) => entry.kind === "verify" && entry.to === input.email);
  if (!verifyEmail) throw new Error(`no verification email sent to ${input.email}`);
  await request(app.getHttpServer()).get("/api/v1/auth/verify-email").query({ token: verifyEmail.token });

  const login = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email: input.email, password });
  const userId: string = login.body.data.user.id;

  const refreshed = await request(app.getHttpServer())
    .post("/api/v1/auth/refresh")
    .send({ refreshToken: login.body.data.refreshToken });

  return { userId, accessToken: refreshed.body.data.accessToken, refreshToken: refreshed.body.data.refreshToken };
}

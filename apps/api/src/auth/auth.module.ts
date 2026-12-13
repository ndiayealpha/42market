import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";

import { PrismaModule } from "../prisma/prisma.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { MailerService } from "./mailer.service.js";
import { GoogleOAuthClient } from "./oauth/google-oauth.client.js";
import { GoogleSignInService } from "./oauth/google-sign-in.service.js";
import { OAuthController } from "./oauth/oauth.controller.js";
import { PasswordService } from "./password.service.js";
import { TokenService } from "./token.service.js";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production.");
  }
  return "dev-only-insecure-jwt-secret-do-not-use-in-production";
}

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: getJwtSecret(),
    }),
  ],
  controllers: [AuthController, OAuthController],
  providers: [AuthService, TokenService, PasswordService, MailerService, JwtAuthGuard, GoogleOAuthClient, GoogleSignInService],
  // JwtModule/TokenService/JwtAuthGuard are reused by every other feature
  // module that needs an authenticated route (`imports: [AuthModule]`) —
  // avoids re-registering JwtModule (and its secret) in each one.
  exports: [JwtModule, TokenService, JwtAuthGuard, MailerService, PasswordService, AuthService, GoogleOAuthClient],
})
export class AuthModule {}

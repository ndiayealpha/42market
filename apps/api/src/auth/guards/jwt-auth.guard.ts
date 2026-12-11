import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";

import { AppError } from "../../common/app-error.js";
import { TokenService } from "../token.service.js";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokens: TokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>();
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : undefined;

    if (!token) {
      throw AppError.unauthorized("UNAUTHENTICATED", "Authentification requise.");
    }

    try {
      request.user = this.tokens.verifyAccessToken(token);
      return true;
    } catch {
      throw AppError.unauthorized("TOKEN_INVALID", "Jeton d'accès invalide ou expiré.");
    }
  }
}

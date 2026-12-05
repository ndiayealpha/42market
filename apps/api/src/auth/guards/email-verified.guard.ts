import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";

import { AppError } from "../../common/app-error.js";
import type { AccessTokenPayload } from "../token.service.js";

/** Apply after `JwtAuthGuard` (reads `req.user`, which only that guard sets). */
@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { user?: AccessTokenPayload }>();
    if (!request.user?.emailVerified) {
      throw AppError.forbidden("EMAIL_NOT_VERIFIED", "Veuillez confirmer votre adresse e-mail.");
    }
    return true;
  }
}

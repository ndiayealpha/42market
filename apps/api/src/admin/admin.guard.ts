import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";

import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";

/**
 * Platform team only. Runs after JwtAuthGuard and re-reads the role from the
 * database: the token's `role` can be up to 15 minutes stale, and an admin
 * right must stop the moment it's withdrawn.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AccessTokenPayload }>();
    const userId = request.user?.sub;
    const user = userId ? await this.prisma.client.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true } }) : null;
    if (!user || !user.isActive || user.role !== "ADMIN") {
      // 404, not 403: the admin area doesn't advertise itself.
      throw AppError.notFound("NOT_FOUND", "Page introuvable.");
    }
    return true;
  }
}

import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { ShopMemberRole, ShopStatus } from "@42markets/db";
import type { Request } from "express";

import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";

export type ShopPermission = "profile:read" | "profile:write" | "stock:read" | "stock:write" | "orders:manage" | "team:read" | "team:manage" | "payouts:manage";

/** Who may do what in a shop's back-office (see `ShopMemberRole` in schema.prisma). */
export const SHOP_PERMISSIONS: Record<ShopMemberRole, readonly ShopPermission[]> = {
  // Payouts (Stripe account, bank details, sales dashboard): the owner only.
  OWNER: ["profile:read", "profile:write", "stock:read", "stock:write", "orders:manage", "team:read", "team:manage", "payouts:manage"],
  MANAGER: ["profile:read", "profile:write", "stock:read", "stock:write", "orders:manage", "team:read", "team:manage"],
  MEMBER: ["profile:read", "stock:read", "orders:manage", "team:read"],
};

export function hasShopPermission(role: ShopMemberRole, permission: ShopPermission): boolean {
  return SHOP_PERMISSIONS[role].includes(permission);
}

export interface ShopAccess {
  shopId: string;
  userId: string;
  role: ShopMemberRole;
  status: ShopStatus;
}

const PERMISSION_KEY = "shopPermission";

/** Declares the permission a `/merchant/shops/:shopId/...` handler needs. */
export const RequireShopPermission = (permission: ShopPermission) => SetMetadata(PERMISSION_KEY, permission);

type ShopRequest = Request & { user?: AccessTokenPayload; shopAccess?: ShopAccess };

/**
 * Runs after `JwtAuthGuard`. The `:shopId` in the URL is only a request,
 * never a proof: access is granted solely from a `shop_members` row for the
 * authenticated user. Not a member → 404 (the shop's existence isn't
 * revealed, same as orders); member without the permission → 403. A
 * suspended shop is read-only.
 */
@Injectable()
export class ShopAccessGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ShopRequest>();
    const userId = request.user?.sub;
    const shopId = request.params.shopId;
    if (!userId) throw AppError.unauthorized("UNAUTHENTICATED", "Authentification requise.");
    if (typeof shopId !== "string" || shopId.length === 0) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");

    const membership = await this.prisma.client.shopMember.findUnique({
      where: { shopId_userId: { shopId, userId } },
      select: { role: true, shop: { select: { status: true } } },
    });
    if (!membership) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");

    const permission = this.reflector.getAllAndOverride<ShopPermission | undefined>(PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    if (!permission) throw AppError.forbidden("FORBIDDEN", "Action non autorisée.");
    if (!hasShopPermission(membership.role, permission)) {
      throw AppError.forbidden("SHOP_PERMISSION_DENIED", "Votre rôle dans cette épicerie ne permet pas cette action.");
    }
    if (membership.shop.status === "SUSPENDED" && permission.endsWith(":write")) {
      throw AppError.forbidden("SHOP_SUSPENDED", "Cette épicerie est suspendue : modifications impossibles.");
    }
    if (membership.shop.status === "SUSPENDED" && permission === "orders:manage" && request.method !== "GET") {
      throw AppError.forbidden("SHOP_SUSPENDED", "Cette épicerie est suspendue : modifications impossibles.");
    }

    request.shopAccess = { shopId, userId, role: membership.role, status: membership.shop.status };
    return true;
  }
}

/** The access `ShopAccessGuard` verified for this request. */
export const CurrentShop = createParamDecorator((_data: unknown, ctx: ExecutionContext): ShopAccess => {
  const access = ctx.switchToHttp().getRequest<ShopRequest>().shopAccess;
  if (!access) throw new Error("CurrentShop used without ShopAccessGuard");
  return access;
});

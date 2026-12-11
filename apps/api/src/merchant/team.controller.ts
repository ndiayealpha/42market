import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseFilters, UseGuards } from "@nestjs/common";
import { type CreateInvitationRequest, createInvitationSchema } from "@42markets/contracts";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { throttleLimit } from "../auth/auth.controller.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CurrentShop, RequireShopPermission, type ShopAccess, ShopAccessGuard } from "./shop-access.js";
import { TeamService } from "./team.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

@Controller("api/v1/merchant/shops/:shopId/team")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, ShopAccessGuard)
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get()
  @RequireShopPermission("team:read")
  async get(@CurrentShop() access: ShopAccess) {
    return { success: true, message: "OK", data: await this.team.get(access) };
  }

  /** Sends an e-mail per call — throttled. */
  @Post("invitations")
  @RequireShopPermission("team:manage")
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async invite(@CurrentShop() access: ShopAccess, @Body(new ZodValidationPipe(createInvitationSchema)) body: CreateInvitationRequest) {
    return { success: true, message: "Invitation envoyée.", data: await this.team.invite(access, body) };
  }

  @Delete("invitations/:invitationId")
  @RequireShopPermission("team:manage")
  async revoke(@CurrentShop() access: ShopAccess, @Param("invitationId") invitationId: string) {
    return { success: true, message: "Invitation annulée.", data: await this.team.revokeInvitation(access, invitationId) };
  }

  @Delete("members/:memberId")
  @RequireShopPermission("team:manage")
  async remove(@CurrentShop() access: ShopAccess, @Param("memberId") memberId: string) {
    return { success: true, message: "Membre retiré de l'équipe.", data: await this.team.removeMember(access, memberId) };
  }
}

/** The invited person's side: preview is public (the token is the secret), accepting needs the invited account. */
@Controller("api/v1/invitations/:token")
@UseFilters(AppExceptionFilter)
export class InvitationController {
  constructor(private readonly team: TeamService) {}

  @Get()
  async preview(@Param("token") token: string) {
    return { success: true, message: "OK", data: await this.team.preview(token) };
  }

  @Post("accept")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async accept(@CurrentUser() user: AccessTokenPayload, @Param("token") token: string) {
    return { success: true, message: "Bienvenue dans l'équipe !", data: await this.team.accept(user.sub, token) };
  }
}

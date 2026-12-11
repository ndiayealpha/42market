import type { CreateInvitationRequest, InvitationPreviewDto, ShopMemberRoleDto, TeamDto } from "@42markets/contracts";
import { Injectable } from "@nestjs/common";
import type { ShopInvitation } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { MailerService } from "../auth/mailer.service.js";
import { TokenService } from "../auth/token.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { ShopAccess } from "./shop-access.js";

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const ROLE_LABELS: Record<ShopMemberRoleDto, string> = { OWNER: "propriétaire", MANAGER: "gérant·e", MEMBER: "équipier·ère" };

/** A manager runs the shop day to day but can't appoint other managers: only the owner can. */
function canGrant(granter: ShopMemberRoleDto, role: ShopMemberRoleDto): boolean {
  if (role === "OWNER") return false;
  return granter === "OWNER" || (granter === "MANAGER" && role === "MEMBER");
}

function invitationState(invitation: Pick<ShopInvitation, "acceptedAt" | "revokedAt" | "expiresAt">, now: Date): InvitationPreviewDto["state"] {
  if (invitation.acceptedAt) return "accepted";
  if (invitation.revokedAt) return "revoked";
  return invitation.expiresAt <= now ? "expired" : "pending";
}

@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mailer: MailerService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async get(access: ShopAccess): Promise<TeamDto> {
    const now = new Date();
    const [members, invitations] = await Promise.all([
      this.db.shopMember.findMany({
        where: { shopId: access.shopId },
        include: { user: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: { createdAt: "asc" },
      }),
      this.db.shopInvitation.findMany({
        where: { shopId: access.shopId, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
        include: { invitedBy: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const canManage = access.role !== "MEMBER";
    return {
      members: members.map((member) => ({
        id: member.id,
        userId: member.userId,
        firstName: member.user.firstName,
        lastName: member.user.lastName,
        // Teammates' e-mails are only shown to those who manage the team.
        email: canManage || member.userId === access.userId ? member.user.email : "",
        role: member.role,
        joinedAtIso: member.createdAt.toISOString(),
        isMe: member.userId === access.userId,
      })),
      invitations: canManage
        ? invitations.map((invitation) => ({
            id: invitation.id,
            email: invitation.email,
            role: invitation.role,
            invitedByName: invitation.invitedBy ? `${invitation.invitedBy.firstName} ${invitation.invitedBy.lastName}`.trim() : null,
            expiresAtIso: invitation.expiresAt.toISOString(),
          }))
        : [],
      canManage,
    };
  }

  /** Inviting the same e-mail again replaces the previous link (a "resend"). */
  async invite(access: ShopAccess, input: CreateInvitationRequest): Promise<TeamDto> {
    if (!canGrant(access.role, input.role)) throw AppError.forbidden("ROLE_NOT_GRANTABLE", "Seul le propriétaire peut nommer un gérant.");
    const alreadyMember = await this.db.shopMember.findFirst({ where: { shopId: access.shopId, user: { email: input.email } }, select: { id: true } });
    if (alreadyMember) throw AppError.conflict("ALREADY_MEMBER", "Cette personne fait déjà partie de l'équipe.", [{ field: "email", message: "Déjà dans l'équipe." }]);

    const [shop, inviter] = await Promise.all([
      this.db.shop.findUniqueOrThrow({ where: { id: access.shopId }, select: { name: true } }),
      this.db.user.findUniqueOrThrow({ where: { id: access.userId }, select: { firstName: true, lastName: true } }),
    ]);
    const { token, hash } = this.tokens.generateOpaqueToken();
    await this.db.$transaction([
      this.db.shopInvitation.updateMany({ where: { shopId: access.shopId, email: input.email, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.db.shopInvitation.create({
        data: { id: createId(), shopId: access.shopId, email: input.email, role: input.role, tokenHash: hash, invitedById: access.userId, expiresAt: new Date(Date.now() + INVITATION_TTL_MS) },
      }),
    ]);
    await this.mailer.sendShopInvitationEmail(input.email, shop.name, `${inviter.firstName} ${inviter.lastName}`.trim(), ROLE_LABELS[input.role], token);
    return this.get(access);
  }

  async revokeInvitation(access: ShopAccess, invitationId: string): Promise<TeamDto> {
    const revoked = await this.db.shopInvitation.updateMany({ where: { id: invitationId, shopId: access.shopId, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    if (revoked.count === 0) throw AppError.notFound("INVITATION_NOT_FOUND", "Invitation introuvable.");
    return this.get(access);
  }

  /** The owner can't be removed (a shop always has one); a manager can only remove team members. */
  async removeMember(access: ShopAccess, memberId: string): Promise<TeamDto> {
    const member = await this.db.shopMember.findFirst({ where: { id: memberId, shopId: access.shopId } });
    if (!member) throw AppError.notFound("MEMBER_NOT_FOUND", "Membre introuvable.");
    if (member.userId === access.userId) throw AppError.conflict("CANNOT_REMOVE_SELF", "Vous ne pouvez pas vous retirer vous-même de l'équipe.");
    if (!canGrant(access.role, member.role)) throw AppError.forbidden("ROLE_NOT_REMOVABLE", "Vous ne pouvez pas retirer ce membre.");
    await this.db.shopMember.delete({ where: { id: member.id } });
    return this.get(access);
  }

  // ── The invited person's side ──────────────────────────────────────────────

  async preview(token: string): Promise<InvitationPreviewDto> {
    const invitation = await this.findByToken(token);
    return {
      shopName: invitation.shop.name,
      role: invitation.role,
      email: invitation.email,
      invitedByName: invitation.invitedBy ? `${invitation.invitedBy.firstName} ${invitation.invitedBy.lastName}`.trim() : null,
      state: invitationState(invitation, new Date()),
    };
  }

  /** Only the account with the invited e-mail can accept — a forwarded link is useless to anyone else. */
  async accept(userId: string, token: string): Promise<{ shopId: string; shopSlug: string }> {
    const invitation = await this.findByToken(token);
    const state = invitationState(invitation, new Date());
    if (state !== "pending") {
      throw AppError.conflict("INVITATION_NOT_PENDING", state === "expired" ? "Cette invitation a expiré : demandez-en une nouvelle." : "Cette invitation n'est plus valable.");
    }
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user || user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw AppError.forbidden("INVITATION_EMAIL_MISMATCH", `Cette invitation est destinée à ${invitation.email}. Connectez-vous avec ce compte pour l'accepter.`);
    }

    await this.db.$transaction(async (tx) => {
      const accepted = await tx.shopInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null }, data: { acceptedAt: new Date() } });
      if (accepted.count === 0) throw AppError.conflict("INVITATION_NOT_PENDING", "Cette invitation n'est plus valable.");
      const existing = await tx.shopMember.findUnique({ where: { shopId_userId: { shopId: invitation.shopId, userId } } });
      if (!existing) await tx.shopMember.create({ data: { id: createId(), shopId: invitation.shopId, userId, role: invitation.role } });
    });
    return { shopId: invitation.shopId, shopSlug: invitation.shop.slug };
  }

  private async findByToken(token: string) {
    const invitation = await this.db.shopInvitation.findUnique({
      where: { tokenHash: this.tokens.hashToken(token) },
      include: { shop: { select: { name: true, slug: true } }, invitedBy: { select: { firstName: true, lastName: true } } },
    });
    if (!invitation) throw AppError.notFound("INVITATION_NOT_FOUND", "Invitation introuvable.");
    return invitation;
  }
}

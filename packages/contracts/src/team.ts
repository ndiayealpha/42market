import { z } from "zod";

import { emailSchema } from "./auth.js";
import { isoTimestampSchema } from "./common.js";
import { shopMemberRoleSchema } from "./merchant.js";

/** Someone already in the shop's team. */
export const teamMemberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  role: shopMemberRoleSchema,
  joinedAtIso: isoTimestampSchema,
  isMe: z.boolean(),
});
export type TeamMemberDto = z.infer<typeof teamMemberSchema>;

export const pendingInvitationSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: shopMemberRoleSchema,
  invitedByName: z.string().nullable(),
  expiresAtIso: isoTimestampSchema,
});
export type PendingInvitationDto = z.infer<typeof pendingInvitationSchema>;

export const teamSchema = z.object({
  members: z.array(teamMemberSchema),
  invitations: z.array(pendingInvitationSchema),
  /** Whether the signed-in member may invite / remove (OWNER, MANAGER). */
  canManage: z.boolean(),
});
export type TeamDto = z.infer<typeof teamSchema>;

/** An owner is never invited: there is exactly one, the applicant. */
export const invitableRoleSchema = z.enum(["MANAGER", "MEMBER"]);

export const createInvitationSchema = z.object({
  email: emailSchema,
  role: invitableRoleSchema,
});
export type CreateInvitationRequest = z.infer<typeof createInvitationSchema>;

/** What the invitation link shows before accepting. */
export const invitationPreviewSchema = z.object({
  shopName: z.string(),
  role: shopMemberRoleSchema,
  email: z.string(),
  invitedByName: z.string().nullable(),
  state: z.enum(["pending", "accepted", "expired", "revoked"]),
});
export type InvitationPreviewDto = z.infer<typeof invitationPreviewSchema>;

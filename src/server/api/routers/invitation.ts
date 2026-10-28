import { z } from "zod";

import { auth } from "@/lib/auth";
import { toWorkspaceRole } from "@/lib/workspace";
import { callAuth } from "@/server/api/better-auth";
import {
  createTRPCRouter,
  privateProcedure,
  publicProcedure,
} from "@/server/api/trpc";

const invitationId = z.object({ id: z.string().min(1) });

const INVITATION_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "canceled",
  "expired",
] as const;

type InvitationStatus = (typeof INVITATION_STATUSES)[number];

function toStatus(status: string, expiresAt: Date): InvitationStatus {
  if (status === "pending" && expiresAt < new Date()) return "expired";
  return INVITATION_STATUSES.find((value) => value === status) ?? "canceled";
}

export const invitationRouter = createTRPCRouter({
  get: publicProcedure.input(invitationId).query(async ({ ctx, input }) => {
    const invitation = await ctx.db.invitation.findUnique({
      where: { id: input.id },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        organization: { select: { id: true, name: true } },
        inviter: { select: { name: true } },
      },
    });

    if (!invitation) return null;

    return {
      id: invitation.id,
      email: invitation.email,
      role: toWorkspaceRole(invitation.role),
      status: toStatus(invitation.status, invitation.expiresAt),
      workspace: invitation.organization,
      inviterName: invitation.inviter.name,
    };
  }),

  listMine: privateProcedure.query(async ({ ctx }) => {
    const invitations = await ctx.db.invitation.findMany({
      where: {
        email: { equals: ctx.session.user.email, mode: "insensitive" },
        status: "pending",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        role: true,
        organization: { select: { id: true, name: true } },
        inviter: { select: { name: true } },
      },
    });

    return invitations.map((invitation) => ({
      id: invitation.id,
      role: toWorkspaceRole(invitation.role),
      workspace: invitation.organization,
      inviterName: invitation.inviter.name,
    }));
  }),

  accept: privateProcedure
    .input(invitationId)
    .mutation(async ({ ctx, input }) => {
      const { invitation } = await callAuth(() =>
        auth.api.acceptInvitation({
          headers: ctx.headers,
          body: { invitationId: input.id },
        }),
      );

      return { workspaceId: invitation.organizationId };
    }),

  decline: privateProcedure
    .input(invitationId)
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.rejectInvitation({
          headers: ctx.headers,
          body: { invitationId: input.id },
        }),
      );
    }),
});

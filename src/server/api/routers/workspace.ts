import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { auth, sendInvitationEmail } from "@/lib/auth";
import {
  createWorkspaceSchema,
  inviteMembersSchema,
  workspaceNameSchema,
  workspaceRoleSchema,
} from "@/lib/schemas/workspace";
import { canManageMembers, toWorkspaceRole } from "@/lib/workspace";
import { callAuth } from "@/server/api/better-auth";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";

const workspaceId = z.string().min(1);

function toSlug(name: string) {
  const base =
    name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "workspace";

  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

async function activateNextWorkspace({
  headers,
  activeWorkspaceId,
  removedWorkspaceId,
}: {
  headers: Headers;
  activeWorkspaceId: string | null | undefined;
  removedWorkspaceId: string;
}) {
  if (activeWorkspaceId && activeWorkspaceId !== removedWorkspaceId) {
    return { activeWorkspaceId };
  }

  const [next] = await callAuth(() => auth.api.listOrganizations({ headers }));

  if (next) {
    await callAuth(() =>
      auth.api.setActiveOrganization({
        headers,
        body: { organizationId: next.id },
      }),
    );
  }

  return { activeWorkspaceId: next?.id ?? null };
}

const membersRouter = createTRPCRouter({
  updateRole: privateProcedure
    .input(
      z.object({
        workspaceId,
        memberId: z.string().min(1),
        role: workspaceRoleSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const member = await ctx.db.member.findFirst({
        where: { id: input.memberId, organizationId: input.workspaceId },
        select: { userId: true },
      });

      if (member?.userId === ctx.session.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "You can't change your own role. Ask another owner or admin.",
        });
      }

      await callAuth(() =>
        auth.api.updateMemberRole({
          headers: ctx.headers,
          body: {
            organizationId: input.workspaceId,
            memberId: input.memberId,
            role: input.role,
          },
        }),
      );
    }),

  remove: privateProcedure
    .input(z.object({ workspaceId, memberId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.removeMember({
          headers: ctx.headers,
          body: {
            organizationId: input.workspaceId,
            memberIdOrEmail: input.memberId,
          },
        }),
      );
    }),
});

const invitationsRouter = createTRPCRouter({
  create: privateProcedure
    .input(inviteMembersSchema.extend({ workspaceId }))
    .mutation(async ({ ctx, input }) => {
      const invited: string[] = [];
      const failed: { email: string; message: string }[] = [];
      const workspace = await ctx.db.organization.findUnique({
        where: { id: input.workspaceId },
        select: { name: true },
      });

      for (const email of new Set(input.emails)) {
        try {
          const invitation = await callAuth(() =>
            auth.api.createInvitation({
              headers: ctx.headers,
              body: {
                organizationId: input.workspaceId,
                email,
                role: input.role,
              },
            }),
          );
          try {
            await sendInvitationEmail({
              ...invitation,
              workspace: workspace?.name ?? "a workspace",
              inviter: ctx.session.user,
            });
          } catch {
            await callAuth(() =>
              auth.api.cancelInvitation({
                headers: ctx.headers,
                body: { invitationId: invitation.id },
              }),
            ).catch(() => undefined);
            failed.push({ email, message: "Couldn't send the email." });
            continue;
          }
          invited.push(email);
        } catch (error) {
          failed.push({
            email,
            message:
              error instanceof TRPCError && error.message
                ? error.message
                : "Couldn't send the invite.",
          });
        }
      }

      return { invited, failed };
    }),

  resend: privateProcedure
    .input(z.object({ workspaceId, invitationId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const invitation = await ctx.db.invitation.findFirst({
        where: {
          id: input.invitationId,
          organizationId: input.workspaceId,
          status: "pending",
        },
        select: {
          email: true,
          role: true,
          organization: { select: { name: true } },
        },
      });

      if (!invitation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "This invitation is no longer pending.",
        });
      }

      const sent = await callAuth(() =>
        auth.api.createInvitation({
          headers: ctx.headers,
          body: {
            organizationId: input.workspaceId,
            email: invitation.email,
            role: toWorkspaceRole(invitation.role),
            resend: true,
          },
        }),
      );
      if (sent.id !== input.invitationId) {
        await callAuth(() =>
          auth.api.cancelInvitation({
            headers: ctx.headers,
            body: { invitationId: input.invitationId },
          }),
        );
      }

      await sendInvitationEmail({
        ...sent,
        workspace: invitation.organization.name,
        inviter: ctx.session.user,
      }).catch(() => {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message: "Couldn't send the email. Please try again.",
        });
      });
    }),

  cancel: privateProcedure
    .input(z.object({ invitationId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.cancelInvitation({
          headers: ctx.headers,
          body: { invitationId: input.invitationId },
        }),
      );
    }),
});

export const workspaceRouter = createTRPCRouter({
  list: privateProcedure.query(async ({ ctx }) => {
    const workspaces = await callAuth(() =>
      auth.api.listOrganizations({ headers: ctx.headers }),
    );
    const activeId = ctx.session.session.activeOrganizationId;

    return {
      workspaces: workspaces
        .map(({ id, name }) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      activeWorkspaceId: workspaces.some(({ id }) => id === activeId)
        ? (activeId ?? null)
        : null,
    };
  }),

  current: privateProcedure.query(async ({ ctx }) => {
    const workspace = await callAuth(() =>
      auth.api.getFullOrganization({ headers: ctx.headers }),
    );

    if (!workspace) return null;

    const members = workspace.members
      .map((member) => ({
        id: member.id,
        userId: member.userId,
        role: toWorkspaceRole(member.role),
        joinedAt: member.createdAt,
        name: member.user.name,
        email: member.user.email,
        image: member.user.image ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const currentMember = members.find(
      ({ userId }) => userId === ctx.session.user.id,
    );

    if (!currentMember) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You're no longer a member of this workspace.",
      });
    }

    const now = new Date();
    const invitations = canManageMembers(currentMember.role)
      ? workspace.invitations
          .filter(({ status }) => status === "pending")
          .map((invitation) => ({
            id: invitation.id,
            email: invitation.email,
            role: toWorkspaceRole(invitation.role),
            expiresAt: invitation.expiresAt,
            isExpired: invitation.expiresAt < now,
            invitedBy:
              members.find(({ userId }) => userId === invitation.inviterId)
                ?.name ?? null,
          }))
          .sort((a, b) => a.email.localeCompare(b.email))
      : [];

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        createdAt: workspace.createdAt,
      },
      currentMember,
      members,
      invitations,
      ownerCount: members.filter(({ role }) => role === "owner").length,
    };
  }),

  create: privateProcedure
    .input(createWorkspaceSchema)
    .mutation(async ({ ctx, input }) => {
      const workspace = await callAuth(() =>
        auth.api.createOrganization({
          headers: ctx.headers,
          body: { name: input.name, slug: toSlug(input.name) },
        }),
      );

      return { id: workspace?.id ?? null };
    }),

  setActive: privateProcedure
    .input(z.object({ workspaceId }))
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.setActiveOrganization({
          headers: ctx.headers,
          body: { organizationId: input.workspaceId },
        }),
      );
    }),

  update: privateProcedure
    .input(z.object({ workspaceId, name: workspaceNameSchema }))
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.updateOrganization({
          headers: ctx.headers,
          body: {
            organizationId: input.workspaceId,
            data: { name: input.name },
          },
        }),
      );
    }),

  leave: privateProcedure
    .input(z.object({ workspaceId }))
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.leaveOrganization({
          headers: ctx.headers,
          body: { organizationId: input.workspaceId },
        }),
      );

      return activateNextWorkspace({
        headers: ctx.headers,
        activeWorkspaceId: ctx.session.session.activeOrganizationId,
        removedWorkspaceId: input.workspaceId,
      });
    }),

  delete: privateProcedure
    .input(z.object({ workspaceId }))
    .mutation(async ({ ctx, input }) => {
      await callAuth(() =>
        auth.api.deleteOrganization({
          headers: ctx.headers,
          body: { organizationId: input.workspaceId },
        }),
      );

      return activateNextWorkspace({
        headers: ctx.headers,
        activeWorkspaceId: ctx.session.session.activeOrganizationId,
        removedWorkspaceId: input.workspaceId,
      });
    }),

  members: membersRouter,
  invitations: invitationsRouter,
});

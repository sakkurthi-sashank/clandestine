import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { CONNECTORS, connectorIdSchema } from "@/lib/connectors";
import { canManageConnectors } from "@/lib/workspace";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import {
  AVAILABLE_CONNECTORS,
  getWorkspaceRole,
  revokeTokens,
} from "@/server/connectors";

const connectorInput = z.object({
  workspaceId: z.string().min(1),
  connector: connectorIdSchema,
});

async function assertCanManage(
  workspaceId: string,
  userId: string,
  action: string,
) {
  const role = await getWorkspaceRole(workspaceId, userId);
  if (!role || !canManageConnectors(role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Only workspace owners and admins can ${action}.`,
    });
  }
}

export const connectorsRouter = createTRPCRouter({
  list: privateProcedure.query(async ({ ctx }) => {
    const workspaceId = ctx.session.session.activeOrganizationId;
    if (!workspaceId) return null;

    const role = await getWorkspaceRole(workspaceId, ctx.session.user.id);
    if (!role) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You're no longer a member of this workspace.",
      });
    }

    const connections = await ctx.db.connection.findMany({
      where: { workspaceId },
      select: {
        connector: true,
        status: true,
        externalAccountName: true,
        externalAccountUrl: true,
        externalAccountImage: true,
        externalUserEmail: true,
        scopes: true,
        webhookEventAt: true,
        createdAt: true,
        connectedBy: { select: { name: true } },
      },
    });

    return {
      workspaceId,
      canManage: canManageConnectors(role),
      available: AVAILABLE_CONNECTORS,
      connections: connections.map((connection) => ({
        connector: connection.connector,
        status: connection.status,
        account: {
          name: connection.externalAccountName,
          url: connection.externalAccountUrl,
          image: connection.externalAccountImage,
          userEmail: connection.externalUserEmail,
        },
        scopes: connection.scopes,
        lastEventAt: connection.webhookEventAt,
        connectedAt: connection.createdAt,
        connectedBy: connection.connectedBy?.name ?? null,
      })),
    };
  }),

  disconnect: privateProcedure
    .input(connectorInput)
    .mutation(async ({ ctx, input }) => {
      const { name } = CONNECTORS[input.connector];
      await assertCanManage(
        input.workspaceId,
        ctx.session.user.id,
        `disconnect ${name}`,
      );

      const where = {
        workspaceId_connector: {
          workspaceId: input.workspaceId,
          connector: input.connector,
        },
      };
      const connection = await ctx.db.connection.findUnique({
        where,
        select: {
          status: true,
          externalAccountId: true,
          accessToken: true,
          refreshToken: true,
          accessTokenExpiresAt: true,
        },
      });

      if (!connection) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `${name} is already disconnected.`,
        });
      }

      await ctx.db.connection.delete({ where });

      if (connection.status === "EXPIRED") return { revoked: true };

      return { revoked: await revokeTokens(input.connector, connection) };
    }),
});

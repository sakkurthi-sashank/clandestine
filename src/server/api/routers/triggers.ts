import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { env } from "@/env";
import { Prisma } from "@/generated/prisma/client";
import { connectorIdSchema } from "@/lib/connectors";
import {
  DEFAULT_TIME_LIMIT,
  type TriggerEventId,
  type TriggerSettings,
  builtinEvents,
  builtinTriggerInputSchema,
  builtinTriggerKeySchema,
  customTriggerInputSchema,
  filterIssue,
  getBuiltin,
} from "@/lib/triggers";
import { canManageTriggers } from "@/lib/workspace";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import { getWorkspaceRole } from "@/server/connectors";
import { db } from "@/server/db";
import { listTriggers } from "@/server/triggers";

const workspaceId = z.string().min(1);
const keyInput = z.object({ workspaceId, key: z.string().min(1) });
const customInput = z.object({ workspaceId, id: z.string().min(1) });

async function assertCanManage(workspaceId: string, userId: string) {
  const role = await getWorkspaceRole(workspaceId, userId);
  if (!role || !canManageTriggers(role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only workspace owners and admins can change triggers.",
    });
  }
}

async function assertValid(
  workspaceId: string,
  events: TriggerEventId[],
  values: TriggerSettings,
) {
  const issue = filterIssue(events, values.filters);
  if (issue) throw new TRPCError({ code: "BAD_REQUEST", message: issue });

  if (!values.providerId) return;
  const provider = await db.provider.findFirst({
    where: { id: values.providerId, workspaceId, agent: values.agent },
    select: { id: true },
  });
  if (!provider) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "That provider was deleted. Choose another one.",
    });
  }
}

function toCustomData(values: z.infer<typeof customTriggerInputSchema>) {
  return {
    name: values.name,
    event: values.event,
    filters: values.filters,
    instructions: values.instructions,
    access: values.access,
    repository: values.repository === "" ? null : values.repository,
    maxMinutes: values.maxMinutes,
    agent: values.agent,
    providerId: values.providerId,
  };
}

function notFound(): never {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "This trigger was already deleted.",
  });
}

export const triggersRouter = createTRPCRouter({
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

    const [triggers, connections, providers, runs] = await Promise.all([
      listTriggers(workspaceId),
      ctx.db.connection.findMany({
        where: { workspaceId, status: "ACTIVE" },
        select: { connector: true },
      }),
      ctx.db.provider.findMany({
        where: { workspaceId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, name: true, agent: true, isDefault: true },
      }),
      ctx.db.agentSession.groupBy({
        by: ["triggerKey"],
        where: { workspaceId },
        _max: { createdAt: true },
      }),
    ]);

    return {
      workspaceId,
      canManage: canManageTriggers(role),
      githubHandle: `@${env.GITHUB_APP_SLUG}`,
      connected: connections.flatMap(
        ({ connector }) => connectorIdSchema.safeParse(connector).data ?? [],
      ),
      providers,
      triggers: triggers.map((trigger) => ({
        ...trigger,
        lastRunAt:
          runs.find(({ triggerKey }) => triggerKey === trigger.key)?._max
            .createdAt ?? null,
      })),
    };
  }),

  setEnabled: privateProcedure
    .input(keyInput.extend({ enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);

      const builtin = builtinTriggerKeySchema.safeParse(input.key);
      if (builtin.success) {
        await ctx.db.trigger.upsert({
          where: {
            workspaceId_builtinKey: {
              workspaceId: input.workspaceId,
              builtinKey: builtin.data,
            },
          },
          create: {
            workspaceId: input.workspaceId,
            builtinKey: builtin.data,
            enabled: input.enabled,
            createdById: ctx.session.user.id,
          },
          update: { enabled: input.enabled },
        });
        return;
      }

      const { count } = await ctx.db.trigger.updateMany({
        where: {
          id: input.key,
          workspaceId: input.workspaceId,
          builtinKey: null,
        },
        data: { enabled: input.enabled },
      });
      if (!count) notFound();
    }),

  saveBuiltin: privateProcedure
    .input(
      z.object({
        workspaceId,
        key: builtinTriggerKeySchema,
        values: builtinTriggerInputSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);

      const builtin = getBuiltin(input.key);
      const options = Object.fromEntries(
        builtin.options.map(({ name }) => [
          name,
          input.values.options[name] ?? false,
        ]),
      );
      await assertValid(
        input.workspaceId,
        builtinEvents(input.key, options),
        input.values,
      );

      const { values } = input;
      const data = {
        filters: values.filters.length ? values.filters : null,
        options: Object.values(options).some(Boolean) ? options : null,
        instructions: values.instructions === "" ? null : values.instructions,
        access: values.access === builtin.access ? null : values.access,
        repository: values.repository === "" ? null : values.repository,
        maxMinutes:
          values.maxMinutes === DEFAULT_TIME_LIMIT ? null : values.maxMinutes,
        agent: values.agent === "claude-code" ? null : values.agent,
        providerId: values.providerId,
      };

      await ctx.db.trigger.upsert({
        where: {
          workspaceId_builtinKey: {
            workspaceId: input.workspaceId,
            builtinKey: input.key,
          },
        },
        create: {
          workspaceId: input.workspaceId,
          builtinKey: input.key,
          createdById: ctx.session.user.id,
          ...data,
          filters: data.filters ?? undefined,
          options: data.options ?? undefined,
        },
        update: {
          ...data,
          filters: data.filters ?? Prisma.DbNull,
          options: data.options ?? Prisma.DbNull,
        },
      });
    }),

  reset: privateProcedure
    .input(z.object({ workspaceId, key: builtinTriggerKeySchema }))
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);

      await ctx.db.trigger.updateMany({
        where: { workspaceId: input.workspaceId, builtinKey: input.key },
        data: {
          filters: Prisma.DbNull,
          options: Prisma.DbNull,
          instructions: null,
          access: null,
          repository: null,
          maxMinutes: null,
          agent: null,
          providerId: null,
        },
      });
    }),

  create: privateProcedure
    .input(z.object({ workspaceId, values: customTriggerInputSchema }))
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      await assertValid(input.workspaceId, [input.values.event], input.values);

      return ctx.db.trigger.create({
        data: {
          workspaceId: input.workspaceId,
          createdById: ctx.session.user.id,
          ...toCustomData(input.values),
        },
        select: { id: true, name: true },
      });
    }),

  update: privateProcedure
    .input(customInput.extend({ values: customTriggerInputSchema }))
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      await assertValid(input.workspaceId, [input.values.event], input.values);

      const { count } = await ctx.db.trigger.updateMany({
        where: {
          id: input.id,
          workspaceId: input.workspaceId,
          builtinKey: null,
        },
        data: toCustomData(input.values),
      });
      if (!count) notFound();
    }),

  delete: privateProcedure
    .input(customInput)
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);

      const { count } = await ctx.db.trigger.deleteMany({
        where: {
          id: input.id,
          workspaceId: input.workspaceId,
          builtinKey: null,
        },
      });
      if (!count) notFound();
    }),
});

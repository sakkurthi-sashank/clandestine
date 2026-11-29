import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import {
  PROVIDER_METHODS,
  type ProviderMethodId,
  providerMethodIdSchema,
  providerNameSchema,
  providerValuesSchema,
} from "@/lib/providers";
import { canManageProviders } from "@/lib/workspace";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import { db } from "@/server/db";
import {
  ProviderCheckError,
  getProviderHandler,
  openProviderValues,
  sealProviderValues,
} from "@/server/providers";
import { getWorkspaceRole } from "@/server/workspace";

const workspaceId = z.string().min(1);
const providerInput = z.object({ workspaceId, id: z.string().min(1) });
const valuesInput = z.record(z.string(), z.string().max(20_000));
const settingsSchema = z.record(z.string(), z.string());

async function assertCanManage(workspaceId: string, userId: string) {
  const role = await getWorkspaceRole(workspaceId, userId);
  if (!role || !canManageProviders(role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only workspace owners and admins can manage providers.",
    });
  }
}

async function findProvider(workspaceId: string, id: string) {
  const provider = await db.provider.findFirst({
    where: { id, workspaceId },
    select: {
      id: true,
      agent: true,
      method: true,
      name: true,
      isDefault: true,
      settings: true,
      secrets: true,
    },
  });
  const method = providerMethodIdSchema.safeParse(provider?.method);

  if (!provider || !method.success) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "This provider was already deleted.",
    });
  }

  return { ...provider, method: method.data };
}

function parseValues(method: ProviderMethodId, values: Record<string, string>) {
  const result = providerValuesSchema(PROVIDER_METHODS[method]).safeParse(
    values,
  );
  if (!result.success) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        result.error.issues[0]?.message ?? "Check the details and try again.",
    });
  }
  return result.data;
}

async function assertAvailable(
  workspaceId: string,
  { name, fingerprint }: { name?: string; fingerprint?: string },
  excludeId?: string,
) {
  const existing = await db.provider.findFirst({
    where: {
      workspaceId,
      id: excludeId ? { not: excludeId } : undefined,
      OR: [
        ...(name
          ? [{ name: { equals: name, mode: "insensitive" as const } }]
          : []),
        ...(fingerprint ? [{ fingerprint }] : []),
      ],
    },
    select: { name: true, fingerprint: true },
  });
  if (!existing) return;

  throw new TRPCError({
    code: "CONFLICT",
    message:
      existing.fingerprint === fingerprint
        ? `These credentials are already saved as “${existing.name}”.`
        : `There's already a provider called “${existing.name}”.`,
  });
}

async function checkValues(
  method: ProviderMethodId,
  values: Record<string, string>,
) {
  try {
    return await getProviderHandler(method).check(values);
  } catch (error) {
    if (!(error instanceof ProviderCheckError)) throw error;
    throw new TRPCError({ code: "BAD_GATEWAY", message: error.message });
  }
}

async function checkNewValues(
  method: ProviderMethodId,
  values: Record<string, string>,
) {
  const check = await checkValues(method, values);
  if (check.status === "INVALID") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: check.message ?? "These credentials didn't work.",
    });
  }
  return check;
}

function isConflict(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function rethrowConflict(error: unknown): never {
  if (isConflict(error)) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "A provider with that name or those credentials already exists.",
    });
  }
  throw error;
}

export const providersRouter = createTRPCRouter({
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

    const providers = await ctx.db.provider.findMany({
      where: { workspaceId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        method: true,
        name: true,
        isDefault: true,
        status: true,
        statusMessage: true,
        settings: true,
        secretHint: true,
        checkedAt: true,
        createdAt: true,
        createdBy: { select: { name: true } },
      },
    });

    return {
      workspaceId,
      canManage: canManageProviders(role),
      providers: providers.flatMap(
        ({ method, settings, createdBy, ...rest }) => {
          const parsed = providerMethodIdSchema.safeParse(method);
          if (!parsed.success) return [];

          return [
            {
              ...rest,
              method: parsed.data,
              agent: PROVIDER_METHODS[parsed.data].agent,
              settings: settingsSchema.safeParse(settings).data ?? {},
              createdBy: createdBy?.name ?? null,
            },
          ];
        },
      ),
    };
  }),

  create: privateProcedure
    .input(
      z.object({
        workspaceId,
        method: providerMethodIdSchema,
        name: providerNameSchema,
        values: valuesInput,
        makeDefault: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);

      const { agent } = PROVIDER_METHODS[input.method];
      const values = parseValues(input.method, input.values);
      const sealed = await sealProviderValues(input.method, values);
      await assertAvailable(input.workspaceId, {
        name: input.name,
        fingerprint: sealed.fingerprint,
      });
      const check = await checkNewValues(input.method, values);

      return ctx.db
        .$transaction(async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "organization" WHERE "id" = ${input.workspaceId} FOR NO KEY UPDATE`;
          const where = {
            workspaceId: input.workspaceId,
            agent,
            isDefault: true,
          };
          const hasDefault = (await tx.provider.count({ where })) > 0;
          const isDefault = input.makeDefault || !hasDefault;
          if (isDefault && hasDefault) {
            await tx.provider.updateMany({ where, data: { isDefault: false } });
          }

          return tx.provider.create({
            data: {
              workspaceId: input.workspaceId,
              agent,
              method: input.method,
              name: input.name,
              isDefault,
              status: check.status,
              statusMessage: check.message,
              checkedAt: new Date(),
              createdById: ctx.session.user.id,
              ...sealed,
            },
            select: {
              id: true,
              name: true,
              isDefault: true,
              status: true,
              statusMessage: true,
            },
          });
        })
        .catch(rethrowConflict);
    }),

  rename: privateProcedure
    .input(providerInput.extend({ name: providerNameSchema }))
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      const provider = await findProvider(input.workspaceId, input.id);
      await assertAvailable(
        input.workspaceId,
        { name: input.name },
        provider.id,
      );

      await ctx.db.provider
        .update({ where: { id: provider.id }, data: { name: input.name } })
        .catch(rethrowConflict);
    }),

  updateCredentials: privateProcedure
    .input(providerInput.extend({ values: valuesInput }))
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      const provider = await findProvider(input.workspaceId, input.id);

      const values = parseValues(provider.method, input.values);
      const sealed = await sealProviderValues(provider.method, values);
      await assertAvailable(
        input.workspaceId,
        { fingerprint: sealed.fingerprint },
        provider.id,
      );
      const check = await checkNewValues(provider.method, values);

      return ctx.db.provider
        .update({
          where: { id: provider.id },
          data: {
            status: check.status,
            statusMessage: check.message,
            checkedAt: new Date(),
            ...sealed,
          },
          select: { name: true, status: true, statusMessage: true },
        })
        .catch(rethrowConflict);
    }),

  check: privateProcedure
    .input(providerInput)
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      const provider = await findProvider(input.workspaceId, input.id);
      const check = await checkValues(
        provider.method,
        await openProviderValues(provider),
      );

      return ctx.db.provider.update({
        where: { id: provider.id },
        data: {
          status: check.status,
          statusMessage: check.message,
          checkedAt: new Date(),
        },
        select: { name: true, status: true, statusMessage: true },
      });
    }),

  setDefault: privateProcedure
    .input(providerInput)
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      const provider = await findProvider(input.workspaceId, input.id);

      await ctx.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "organization" WHERE "id" = ${input.workspaceId} FOR NO KEY UPDATE`;
        await tx.provider.updateMany({
          where: {
            workspaceId: input.workspaceId,
            agent: provider.agent,
            isDefault: true,
          },
          data: { isDefault: false },
        });
        await tx.provider.update({
          where: { id: provider.id },
          data: { isDefault: true },
        });
      });
    }),

  delete: privateProcedure
    .input(providerInput)
    .mutation(async ({ ctx, input }) => {
      await assertCanManage(input.workspaceId, ctx.session.user.id);
      const provider = await findProvider(input.workspaceId, input.id);

      return ctx.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "organization" WHERE "id" = ${input.workspaceId} FOR NO KEY UPDATE`;
        const removed = await tx.provider.delete({
          where: { id: provider.id },
        });
        if (!removed.isDefault) return { promoted: null };

        const next = await tx.provider.findFirst({
          where: { workspaceId: input.workspaceId, agent: provider.agent },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { id: true, name: true },
        });
        if (!next) return { promoted: null };

        await tx.provider.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
        return { promoted: next.name };
      });
    }),
});

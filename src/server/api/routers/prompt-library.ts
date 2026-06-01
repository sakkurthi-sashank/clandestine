import { z } from "zod";

import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";

export const promptLibraryRouter = createTRPCRouter({
  list: privateProcedure.query(({ ctx }) => {
    return ctx.db.prompt.findMany({
      where: {
        userId: ctx.session.user.id,
      },
      orderBy: {
        updatedAt: "desc",
      },
    });
  }),

  create: privateProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(120),
        content: z.string().trim().min(1).max(8000),
      }),
    )
    .mutation(({ ctx, input }) => {
      return ctx.db.prompt.create({
        data: {
          name: input.name,
          content: input.content,
          userId: ctx.session.user.id,
        },
      });
    }),

  update: privateProcedure
    .input(
      z.object({
        id: z.string().min(1),
        name: z.string().trim().min(1).max(120),
        content: z.string().trim().min(1).max(8000),
      }),
    )
    .mutation(({ ctx, input }) => {
      return ctx.db.prompt.update({
        where: {
          id: input.id,
          userId: ctx.session.user.id,
        },
        data: {
          name: input.name,
          content: input.content,
        },
      });
    }),

  delete: privateProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ ctx, input }) => {
      return ctx.db.prompt.delete({
        where: {
          id: input.id,
          userId: ctx.session.user.id,
        },
      });
    }),
});

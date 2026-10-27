import { supportRequestSchema } from "@/lib/schemas/support";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";

export const supportRouter = createTRPCRouter({
  create: privateProcedure
    .input(supportRequestSchema)
    .mutation(({ ctx, input }) => {
      return ctx.db.supportRequest.create({
        data: {
          ...input,
          userId: ctx.session.user.id,
        },
        select: { id: true },
      });
    }),
});

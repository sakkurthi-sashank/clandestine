import { feedbackSchema } from "@/lib/schemas/feedback";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";

export const feedbackRouter = createTRPCRouter({
  create: privateProcedure.input(feedbackSchema).mutation(({ ctx, input }) => {
    return ctx.db.feedback.create({
      data: {
        ...input,
        userId: ctx.session.user.id,
      },
      select: { id: true },
    });
  }),
});

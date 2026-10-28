import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";
import { feedbackRouter } from "@/server/api/routers/feedback";
import { healthRouter } from "@/server/api/routers/health";
import { promptsRouter } from "@/server/api/routers/prompts";
import { supportRouter } from "@/server/api/routers/support";

export const appRouter = createTRPCRouter({
  health: healthRouter,
  prompts: promptsRouter,
  feedback: feedbackRouter,
  support: supportRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);

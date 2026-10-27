import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";
import { feedbackRouter } from "@/server/api/routers/feedback";
import { healthRouter } from "@/server/api/routers/health";
import { promptsRouter } from "@/server/api/routers/prompts";
import { supportRouter } from "@/server/api/routers/support";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  health: healthRouter,
  prompts: promptsRouter,
  feedback: feedbackRouter,
  support: supportRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);

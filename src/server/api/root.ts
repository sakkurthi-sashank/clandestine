import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";
import { activityRouter } from "@/server/api/routers/activity";
import { connectorsRouter } from "@/server/api/routers/connectors";
import { feedbackRouter } from "@/server/api/routers/feedback";
import { healthRouter } from "@/server/api/routers/health";
import { invitationRouter } from "@/server/api/routers/invitation";
import { providersRouter } from "@/server/api/routers/providers";
import { supportRouter } from "@/server/api/routers/support";
import { workspaceRouter } from "@/server/api/routers/workspace";

export const appRouter = createTRPCRouter({
  health: healthRouter,
  feedback: feedbackRouter,
  support: supportRouter,
  workspace: workspaceRouter,
  invitation: invitationRouter,
  connectors: connectorsRouter,
  activity: activityRouter,
  providers: providersRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);

import type { RouterOutputs } from "@/trpc/react";

export type ActivityThread = RouterOutputs["activity"]["list"]["items"][number];

export type ActivityEntry = ActivityThread["followUps"][number];

export type ActivityType = ActivityEntry["type"];

export type ActivityStatus = NonNullable<ActivityEntry["status"]>;

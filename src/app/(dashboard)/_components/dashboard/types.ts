import type { RouterOutputs } from "@/trpc/react";

export type Overview = NonNullable<RouterOutputs["dashboard"]["overview"]>;

export type DashboardRange = "7d" | "30d" | "90d";

export type DaySeries = Overview["series"][number];

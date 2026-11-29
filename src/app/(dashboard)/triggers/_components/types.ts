import type { RouterOutputs } from "@/trpc/react";

export type TriggersData = NonNullable<RouterOutputs["triggers"]["list"]>;

export type Trigger = TriggersData["triggers"][number];

export type ProviderOption = TriggersData["providers"][number];

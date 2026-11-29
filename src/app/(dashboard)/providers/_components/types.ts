import type { RouterOutputs } from "@/trpc/react";

export type ProviderList = NonNullable<RouterOutputs["providers"]["list"]>;

export type Provider = ProviderList["providers"][number];

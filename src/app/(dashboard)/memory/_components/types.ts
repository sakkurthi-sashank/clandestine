import type { RouterOutputs } from "@/trpc/react";

export type MemoryData = NonNullable<RouterOutputs["memory"]["list"]>;

export type Memory = MemoryData["memories"][number];

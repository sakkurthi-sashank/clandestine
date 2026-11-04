import type { RouterOutputs } from "@/trpc/react";

export type ConnectorList = NonNullable<RouterOutputs["connectors"]["list"]>;

export type ConnectorConnection = ConnectorList["connections"][number];

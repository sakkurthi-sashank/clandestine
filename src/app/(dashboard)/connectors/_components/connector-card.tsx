import { TriangleAlertIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Connector } from "@/lib/connectors";

import { IconTile } from "../../_components/icon-tile";
import type { ConnectorConnection } from "./types";

export function ConnectorCard({
  connector,
  status,
  children,
}: {
  connector: Connector;
  status: ConnectorConnection["status"] | null;
  children: React.ReactNode;
}) {
  const { name, description, icon: Icon } = connector;

  return (
    <Card size="sm" className="w-full">
      <CardHeader>
        <IconTile className="size-10 [&_svg]:size-5">
          <Icon />
        </IconTile>
        <CardAction className="flex h-8 items-center">{children}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <CardTitle>{name}</CardTitle>
          {status === "EXPIRED" && (
            <Badge variant="destructive">
              <TriangleAlertIcon strokeWidth={1.75} />
              Access expired
            </Badge>
          )}
        </div>
        <CardDescription className="line-clamp-2 min-h-10 text-[13px] leading-5">
          {description}
        </CardDescription>
      </CardContent>
    </Card>
  );
}

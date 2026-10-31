import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Connector } from "@/lib/connectors";

export function ConnectorCard({ connector }: { connector: Connector }) {
  const { name, description, icon: Icon } = connector;

  return (
    <Card size="sm" className="w-full">
      <CardHeader>
        <div className="bg-background flex size-10 items-center justify-center rounded-lg border">
          <Icon className="size-5" />
        </div>
        <CardAction>
          <Button variant="outline" size="sm" aria-label={`Connect ${name}`}>
            Connect
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <CardTitle>{name}</CardTitle>
        <CardDescription className="line-clamp-2 min-h-10 text-[13px] leading-5">
          {description}
        </CardDescription>
      </CardContent>
    </Card>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CONNECTOR_IDS,
  CONNECTORS,
  type ConnectorCallback,
  type ConnectorId,
} from "@/lib/connectors";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { ConnectorCard } from "./connector-card";
import { ConnectorDialog } from "./connector-dialog";
import { notifyConnectorResult } from "./notify-connector-result";

export function ConnectorGrid({
  callback,
}: {
  callback: ConnectorCallback | null;
}) {
  const router = useRouter();
  const list = api.connectors.list.useQuery();
  const [openId, setOpenId] = useState<ConnectorId | null>(
    callback?.status === "connected" ? callback.connector : null,
  );
  const handledCallback = useRef(false);

  useEffect(() => {
    if (!callback || !list.data || handledCallback.current) return;
    handledCallback.current = true;

    const connected = list.data.connections.some(
      ({ connector, status }) =>
        connector === callback.connector && status === "ACTIVE",
    );
    if (callback.status !== "connected" || connected) {
      notifyConnectorResult(callback);
    }

    router.replace("/connectors", { scroll: false });
  }, [callback, list.data, router]);

  if (list.error) {
    return (
      <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        {getErrorMessage(list.error, "Couldn't load your connectors.")}
        <Button
          variant="outline"
          size="sm"
          className="cursor-pointer self-start sm:self-auto"
          loading={list.isRefetching}
          onClick={() => list.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const data = list.data;
  if (data === null) return null;

  return (
    <div className="grid grid-cols-1 gap-4 pb-6 @xl:grid-cols-2 @4xl:grid-cols-3">
      {CONNECTOR_IDS.map((id) => {
        const connector = CONNECTORS[id];
        const connection =
          data?.connections.find((item) => item.connector === id) ?? null;
        const action = !connection
          ? "Connect"
          : connection.status === "ACTIVE"
            ? "Manage"
            : "Reconnect";

        return (
          <ConnectorCard
            key={id}
            connector={connector}
            status={connection?.status ?? null}
          >
            {!data ? (
              <Skeleton className="h-8 w-18.5" />
            ) : data.available.includes(id) ? (
              <ConnectorDialog
                id={id}
                workspaceId={data.workspaceId}
                canManage={data.canManage}
                connection={connection}
                open={openId === id}
                onOpenChange={(open) => setOpenId(open ? id : null)}
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="cursor-pointer"
                  aria-label={`${action} ${connector.name}`}
                >
                  {action}
                </Button>
              </ConnectorDialog>
            ) : (
              <span className="text-muted-foreground px-2.5 text-sm">
                Coming soon
              </span>
            )}
          </ConnectorCard>
        );
      })}
    </div>
  );
}

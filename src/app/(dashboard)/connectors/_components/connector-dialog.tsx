"use client";

import { format, formatDistanceToNowStrict } from "date-fns";
import {
  AppWindowIcon,
  ArrowUpRightIcon,
  CheckIcon,
  LockIcon,
  ShieldIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/brand-logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CONNECTORS, type Connector, type ConnectorId } from "@/lib/connectors";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

import { ConnectorTile } from "./connector-tile";
import { DisconnectConnectorDialog } from "./disconnect-connector-dialog";
import { notifyConnectorResult } from "./notify-connector-result";
import type { ConnectorConnection } from "./types";
import { useConnectorPopup } from "./use-connector-popup";

function ConnectionDiagram({
  connector,
  connected,
}: {
  connector: Connector;
  connected: boolean;
}) {
  const { icon: Icon } = connector;

  return (
    <div aria-hidden className="flex items-center">
      <ConnectorTile>
        <BrandMark />
      </ConnectorTile>
      <div className="relative flex w-12 items-center justify-center">
        <span
          className={cn(
            "border-muted-foreground/40 w-full border-t border-dashed transition-colors duration-150",
            connected && "border-primary border-solid",
          )}
        />
        {connected && (
          <span className="bg-primary text-primary-foreground ring-popover absolute flex size-4 items-center justify-center rounded-full ring-4">
            <CheckIcon className="size-2.5" strokeWidth={3} />
          </span>
        )}
      </div>
      <ConnectorTile>
        <Icon />
      </ConnectorTile>
    </div>
  );
}

function AccountCard({
  connector,
  connection,
}: {
  connector: Connector;
  connection: ConnectorConnection;
}) {
  const { account, status, lastEventAt, connectedBy, connectedAt } = connection;

  return (
    <div className="rounded-lg border">
      <div className="flex items-center gap-3 p-3">
        <Avatar className="size-9 rounded-md after:rounded-md">
          {account.image && (
            <AvatarImage src={account.image} alt="" className="rounded-md" />
          )}
          <AvatarFallback className="rounded-md text-sm font-medium">
            {account.name.trim().charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{account.name}</p>
          {account.userEmail && (
            <p className="text-muted-foreground truncate text-[13px]">
              Authorized as {account.userEmail}
            </p>
          )}
        </div>
        {account.url && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" asChild>
                <a
                  href={account.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${account.name} in ${connector.name}`}
                >
                  <ArrowUpRightIcon strokeWidth={1.75} />
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Open in {connector.name}</TooltipContent>
          </Tooltip>
        )}
      </div>
      {status === "ACTIVE" && (
        <div className="flex h-10 items-center justify-between gap-3 border-t px-3 text-[13px]">
          <span className="flex shrink-0 items-center gap-2 font-medium">
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                lastEventAt ? "bg-primary" : "bg-muted-foreground/50",
              )}
            />
            Live updates
          </span>
          <span className="text-muted-foreground truncate">
            {lastEventAt
              ? `Last update ${formatDistanceToNowStrict(lastEventAt, { addSuffix: true })}`
              : "No updates yet"}
          </span>
        </div>
      )}
      <p className="text-muted-foreground border-t px-3 py-2 text-xs">
        Connected{connectedBy && ` by ${connectedBy}`} on{" "}
        {format(connectedAt, "MMM d, yyyy")}
      </p>
    </div>
  );
}

function AccessList({
  title,
  access,
}: {
  title: string;
  access: Connector["access"];
}) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-muted-foreground text-xs font-medium">{title}</h3>
      <ul>
        {access.map(({ scope, label, icon: Icon }) => (
          <li key={scope} className="flex h-8 items-center gap-2.5 text-[13px]">
            <Icon
              className="text-muted-foreground size-4 shrink-0"
              strokeWidth={1.75}
            />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Note({
  icon: Icon,
  className,
  children,
}: {
  icon: LucideIcon;
  className?: string;
  children: string;
}) {
  return (
    <p
      className={cn(
        "text-muted-foreground flex gap-2 text-xs leading-5",
        className,
      )}
    >
      <Icon className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
      {children}
    </p>
  );
}

export function ConnectorDialog({
  id,
  workspaceId,
  connection,
  canManage,
  open,
  onOpenChange,
  children,
}: {
  id: ConnectorId;
  workspaceId: string;
  connection: ConnectorConnection | null;
  canManage: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const connector = CONNECTORS[id];
  const { name, category, website, description } = connector;
  const utils = api.useUtils();
  const [redirecting, setRedirecting] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const authorizeUrl = `/api/connectors/${id}/authorize?${new URLSearchParams({ workspaceId })}`;

  const popup = useConnectorPopup(id, async (result, initiated) => {
    if (initiated) notifyConnectorResult(result);
    await utils.connectors.list.invalidate();
    if (initiated && result.status === "connected") onOpenChange(true);
  });

  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setRedirecting(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const active = connection?.status === "ACTIVE";
  const access = active
    ? connector.access.filter(({ scope }) => connection.scopes.includes(scope))
    : connector.access;

  const note =
    connection && !active ? (
      <Note icon={TriangleAlertIcon} className="text-destructive">
        {canManage
          ? `Access was removed or expired. Reconnect ${name} to keep syncing.`
          : `Access was removed or expired. Ask a workspace owner or admin to reconnect ${name}.`}
      </Note>
    ) : !canManage ? (
      <Note icon={ShieldIcon}>
        {`Only workspace owners and admins can ${connection ? "disconnect" : "connect"} ${name}.`}
      </Note>
    ) : (
      !connection && (
        <Note icon={LockIcon}>
          {`You'll approve access on ${name}. Tokens are encrypted, and owners and admins can disconnect at any time.`}
        </Note>
      )
    );

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => !redirecting && onOpenChange(next)}
      >
        <DialogTrigger asChild>{children}</DialogTrigger>
        <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-110">
          <div className="flex flex-col gap-5 overflow-y-auto p-6">
            <ConnectionDiagram connector={connector} connected={active} />
            <DialogHeader className="gap-1.5">
              <DialogTitle className="text-base">{name}</DialogTitle>
              <p className="text-muted-foreground flex items-center gap-1.5 text-[13px]">
                {category}
                <span aria-hidden>·</span>
                <a
                  href={website}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground focus-visible:ring-ring/50 inline-flex cursor-pointer items-center gap-0.5 rounded-sm transition-colors duration-150 outline-none focus-visible:ring-3"
                >
                  {new URL(website).host}
                  <ArrowUpRightIcon className="size-3.5" strokeWidth={1.75} />
                </a>
              </p>
            </DialogHeader>
            <DialogDescription className="leading-6">
              {description}
            </DialogDescription>

            {connection && (
              <AccountCard connector={connector} connection={connection} />
            )}

            {access.length > 0 && (
              <AccessList
                title={
                  active ? "Clandestine can" : "Clandestine will be able to"
                }
                access={access}
              />
            )}

            {note && (
              <div
                aria-live="polite"
                className="grid *:col-start-1 *:row-start-1"
              >
                <div className={cn(popup.waiting && "invisible")}>{note}</div>
                {popup.waiting && (
                  <Note icon={AppWindowIcon}>
                    {`Finish connecting in the ${name} window.`}
                  </Note>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="bg-muted/40 border-t px-6 py-4">
            {connection && canManage && (
              <Button
                variant="destructive"
                className="cursor-pointer sm:mr-auto"
                onClick={() => setDisconnectOpen(true)}
              >
                Disconnect
              </Button>
            )}
            {active ? (
              <DialogClose asChild>
                <Button variant="outline" className="cursor-pointer" autoFocus>
                  Done
                </Button>
              </DialogClose>
            ) : (
              <form
                action={`/api/connectors/${id}/authorize`}
                method="get"
                className="contents"
                onSubmit={(event) => {
                  if (popup.open(authorizeUrl)) event.preventDefault();
                  else setRedirecting(true);
                }}
              >
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="cursor-pointer"
                    disabled={redirecting}
                  >
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  className="cursor-pointer"
                  autoFocus
                  disabled={!canManage}
                  loading={redirecting || popup.waiting}
                >
                  {connection ? "Reconnect" : "Connect"} {name}
                </Button>
              </form>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {connection && (
        <DisconnectConnectorDialog
          id={id}
          workspaceId={workspaceId}
          accountName={connection.account.name}
          open={disconnectOpen}
          onOpenChange={setDisconnectOpen}
          onDisconnected={() => {
            setDisconnectOpen(false);
            onOpenChange(false);
          }}
        />
      )}
    </>
  );
}

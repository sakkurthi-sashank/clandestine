import { toast } from "sonner";

import {
  CONNECTORS,
  type ConnectorCallback,
  type ConnectorCallbackStatus,
} from "@/lib/connectors";

const MESSAGES: Record<
  Exclude<ConnectorCallbackStatus, "connected">,
  string
> = {
  cancelled: "You cancelled before approving access.",
  requested: "An organization owner needs to approve the install first.",
  expired: "The request expired. Try connecting again.",
  forbidden: "Only workspace owners and admins can connect apps.",
  taken: "That account is already connected to another workspace.",
  failed: "Something went wrong. Try connecting again.",
};

export function notifyConnectorResult({
  connector,
  status,
}: ConnectorCallback) {
  const { name } = CONNECTORS[connector];

  if (status === "connected") {
    toast.success(`${name} connected`);
  } else if (status === "cancelled" || status === "requested") {
    toast(`${name} wasn't connected`, { description: MESSAGES[status] });
  } else {
    toast.error(`Couldn't connect ${name}`, { description: MESSAGES[status] });
  }
}

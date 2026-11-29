import { CONNECTORS } from "@/lib/connectors";
import { parseMemoryCommand } from "@/lib/memory";
import { getEvent } from "@/lib/triggers";
import { type ActivityInput, recordActivity } from "@/server/activity";
import { getAccessToken } from "@/server/connectors";
import { runMemoryCommand } from "@/server/memory";
import type {
  IncomingTrigger,
  OAuthConnector,
} from "@/server/connectors/types";
import { listTriggers, selectTriggers } from "@/server/triggers";

import {
  cancelSession,
  findLatestSession,
  queueFollowUp,
  runTurn,
  startSession,
} from ".";

const NOT_SET_UP =
  "Clandestine isn't set up to respond here. A workspace admin can turn this on under Triggers in Clandestine.";

export async function dispatchTrigger({
  connector,
  workspaceId,
  type,
  activityId,
  incoming,
}: {
  connector: OAuthConnector;
  workspaceId: string;
  type: string;
  activityId: string | null;
  incoming: IncomingTrigger;
}) {
  let parentId = activityId;
  const parent = async () => {
    if (parentId) return parentId;
    const [row] = await recordActivity([
      {
        workspaceId,
        type: "WEBHOOK",
        connector: connector.id,
        event: type,
        title: incoming.subject.title,
        context: incoming.subject.context ?? undefined,
        summary: incoming.summary,
        actor: incoming.actor ?? undefined,
        url: incoming.subject.url,
      },
    ]);
    parentId = row?.id ?? null;
    if (!parentId) throw new Error("Couldn't record the triggering event");
    return parentId;
  };

  const note = async (
    entry: Pick<ActivityInput, "title" | "summary" | "body">,
  ) => {
    await recordActivity([
      {
        ...entry,
        workspaceId,
        type: "TRIGGER",
        parentId: await parent(),
        connector: connector.id,
        event: incoming.event,
      },
    ]);
  };

  const withToken = async (action: (accessToken: string) => Promise<void>) => {
    try {
      const accessToken = await getAccessToken(workspaceId, connector.id);
      if (accessToken) await action(accessToken);
    } catch (error) {
      console.error(`Couldn't respond to ${connector.id} event`, error);
    }
  };

  const { direct } = getEvent(incoming.event);
  if ((direct || incoming.stop) && !incoming.trusted) {
    const reason =
      connector.id === "github"
        ? "doesn't have write access"
        : `isn't part of your ${CONNECTORS[connector.id].name} workspace`;
    await note({
      title: "Skipped",
      summary: `${incoming.actor?.name ?? "This person"} ${reason}, so Clandestine didn't respond`,
    });
    return;
  }

  if (incoming.stop) {
    const session = await findLatestSession(workspaceId, incoming.subject.key);
    if (session) await cancelSession(session.id, "Stopped.");
    return;
  }

  const command =
    direct && incoming.request ? parseMemoryCommand(incoming.request) : null;
  if (command) {
    const { reply, activity } = await runMemoryCommand({
      workspaceId,
      connector: connector.id,
      incoming,
      command,
    });
    if (activity) {
      await recordActivity([
        {
          ...activity,
          workspaceId,
          type: "MEMORY",
          parentId: await parent(),
          connector: connector.id,
          event: incoming.event,
          title: "Memory",
        },
      ]);
    }
    await withToken((accessToken) =>
      connector.postReply(accessToken, incoming.replyTo, { body: reply }),
    );
    return;
  }

  const triggers = await listTriggers(workspaceId);

  if (incoming.continues) {
    const session = await findLatestSession(workspaceId, incoming.subject.key);
    const trigger = triggers.find(
      ({ key, enabled }) => key === session?.triggerKey && enabled,
    );
    if (session && trigger) {
      await queueFollowUp(session.id, incoming, await parent());
      await withToken((accessToken) =>
        connector.acknowledge(accessToken, incoming.replyTo),
      );
      await runTurn(session.id);
      return;
    }
  }

  const selected = selectTriggers(triggers, incoming);
  if (!selected.length) {
    if (!direct) return;
    await note({
      title: "Not handled",
      summary: "No trigger handles this, so Clandestine said it isn't set up",
    });
    await withToken((accessToken) =>
      connector.postReply(accessToken, incoming.replyTo, { body: NOT_SET_UP }),
    );
    return;
  }

  const started: string[] = [];
  for (const trigger of selected) {
    const outcome = await startSession({
      workspaceId,
      trigger,
      incoming,
      parentId: await parent(),
    });
    if ("sessionId" in outcome) {
      started.push(outcome.sessionId);
    } else {
      await note({ title: trigger.name, summary: outcome.skipped });
    }
  }
  if (!started.length) return;

  await withToken((accessToken) =>
    connector.acknowledge(accessToken, incoming.replyTo),
  );
  await Promise.all(started.map((sessionId) => runTurn(sessionId)));
}

import {
  AtSignIcon,
  BellIcon,
  BugIcon,
  CircleDotIcon,
  EyeIcon,
  FolderGitIcon,
  FolderIcon,
  GitPullRequestIcon,
  HashIcon,
  type LucideIcon,
  SendIcon,
  SquarePenIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { z } from "zod";

import { GitHubIcon } from "@/components/ui/icons/github";
import { JiraIcon } from "@/components/ui/icons/jira";
import { LinearIcon } from "@/components/ui/icons/linear";
import { SentryIcon } from "@/components/ui/icons/sentry";
import { SlackIcon } from "@/components/ui/icons/slack";

export const CONNECTOR_IDS = [
  "linear",
  "github",
  "slack",
  "jira",
  "sentry",
] as const;

export type ConnectorId = (typeof CONNECTOR_IDS)[number];

export const connectorIdSchema = z.enum(CONNECTOR_IDS);

export type Connector = {
  name: string;
  description: string;
  category: string;
  website: string;
  accessSettings: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  access: { scope: string; label: string; icon: LucideIcon }[];
};

export const CONNECTORS: Record<ConnectorId, Connector> = {
  linear: {
    name: "Linear",
    description:
      "Sync issues, projects and cycles as they change, and edit them from your workspace.",
    category: "Issue tracking",
    website: "https://linear.app",
    accessSettings: "Linear under Settings → Applications",
    icon: LinearIcon,
    access: [
      {
        scope: "read",
        label: "Read issues, projects, cycles and comments",
        icon: EyeIcon,
      },
      {
        scope: "write",
        label: "Create and edit issues, projects and cycles",
        icon: SquarePenIcon,
      },
    ],
  },
  github: {
    name: "GitHub",
    description:
      "Link repositories, pull requests and issues to give your team full code context.",
    category: "Source control",
    website: "https://github.com",
    accessSettings: "GitHub under Settings → Applications",
    icon: GitHubIcon,
    access: [
      {
        scope: "contents:read",
        label: "Read code, branches and commits",
        icon: FolderGitIcon,
      },
      {
        scope: "pull_requests:read",
        label: "Read pull requests and reviews",
        icon: GitPullRequestIcon,
      },
      {
        scope: "issues:read",
        label: "Read issues and comments",
        icon: CircleDotIcon,
      },
    ],
  },
  slack: {
    name: "Slack",
    description:
      "Post updates to channels and get notified when something needs your attention.",
    category: "Messaging",
    website: "https://slack.com",
    accessSettings: "Slack under Tools & settings → Manage apps",
    icon: SlackIcon,
    access: [
      {
        scope: "team:read",
        label: "View the workspace name and icon",
        icon: EyeIcon,
      },
      {
        scope: "channels:read",
        label: "View public channels",
        icon: HashIcon,
      },
      {
        scope: "app_mentions:read",
        label: "Read messages that mention Clandestine",
        icon: AtSignIcon,
      },
      {
        scope: "chat:write",
        label: "Post messages in channels it's added to",
        icon: SendIcon,
      },
    ],
  },
  jira: {
    name: "Jira",
    description:
      "Sync issues, epics and sprints from your Jira projects and create tickets from your workspace.",
    category: "Issue tracking",
    website: "https://www.atlassian.com/software/jira",
    accessSettings: "your Atlassian account under Connected apps",
    icon: JiraIcon,
    access: [
      {
        scope: "read:jira-work",
        label: "Read projects, issues and comments",
        icon: EyeIcon,
      },
      {
        scope: "write:jira-work",
        label: "Create and edit issues and comments",
        icon: SquarePenIcon,
      },
      {
        scope: "manage:jira-webhook",
        label: "Get notified when issues and comments change",
        icon: BellIcon,
      },
    ],
  },
  sentry: {
    name: "Sentry",
    description:
      "Get notified when issues are created or regress, and resolve them from your workspace.",
    category: "Error monitoring",
    website: "https://sentry.io",
    accessSettings: "Sentry under Settings → Integrations",
    icon: SentryIcon,
    access: [
      {
        scope: "org:read",
        label: "View the organization name and icon",
        icon: EyeIcon,
      },
      {
        scope: "project:read",
        label: "View projects",
        icon: FolderIcon,
      },
      {
        scope: "event:read",
        label: "Read issues, events and comments",
        icon: BugIcon,
      },
      {
        scope: "event:write",
        label: "Resolve, assign and comment on issues",
        icon: SquarePenIcon,
      },
    ],
  },
};

export const CONNECTOR_CHANNEL = "connectors";

export const connectorCallbackSchema = z.object({
  connector: connectorIdSchema,
  status: z.enum([
    "connected",
    "cancelled",
    "requested",
    "expired",
    "forbidden",
    "failed",
  ]),
});

export type ConnectorCallback = z.infer<typeof connectorCallbackSchema>;

export type ConnectorCallbackStatus = ConnectorCallback["status"];

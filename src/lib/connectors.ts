import {
  AtSignIcon,
  CircleDotIcon,
  EyeIcon,
  FolderGitIcon,
  GitPullRequestIcon,
  HashIcon,
  type LucideIcon,
  SendIcon,
  SmilePlusIcon,
  SquarePenIcon,
  UserRoundCheckIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { z } from "zod";

import { GitHubIcon } from "@/components/ui/icons/github";
import { LinearIcon } from "@/components/ui/icons/linear";
import { SlackIcon } from "@/components/ui/icons/slack";

export const CONNECTOR_IDS = ["linear", "github", "slack"] as const;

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
      "Assign or mention Clandestine on issues, and it moves them through your workflow as it works.",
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
      {
        scope: "app:assignable",
        label: "Be assigned issues",
        icon: UserRoundCheckIcon,
      },
      {
        scope: "app:mentionable",
        label: "Be mentioned in issues and comments",
        icon: AtSignIcon,
      },
    ],
  },
  github: {
    name: "GitHub",
    description:
      "Mention Clandestine on issues and pull requests to get reviews, fixes and new pull requests.",
    category: "Source control",
    website: "https://github.com",
    accessSettings: "GitHub under Settings → Applications",
    icon: GitHubIcon,
    access: [
      {
        scope: "contents:write",
        label: "Read code and push branches and commits",
        icon: FolderGitIcon,
      },
      {
        scope: "pull_requests:write",
        label: "Open, review and comment on pull requests",
        icon: GitPullRequestIcon,
      },
      {
        scope: "issues:write",
        label: "Read and comment on issues",
        icon: CircleDotIcon,
      },
    ],
  },
  slack: {
    name: "Slack",
    description:
      "Mention Clandestine in any channel it's in to hand it a request, right from the conversation.",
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
      {
        scope: "reactions:write",
        label: "React to messages that mention Clandestine",
        icon: SmilePlusIcon,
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
    "taken",
    "failed",
  ]),
});

export type ConnectorCallback = z.infer<typeof connectorCallbackSchema>;

export type ConnectorCallbackStatus = ConnectorCallback["status"];

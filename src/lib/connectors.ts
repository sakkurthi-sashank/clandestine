import { EyeIcon, type LucideIcon, SquarePenIcon } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { z } from "zod";

import { GitHubIcon } from "@/components/ui/icons/github";
import { JiraIcon } from "@/components/ui/icons/jira";
import { LinearIcon } from "@/components/ui/icons/linear";
import { SlackIcon } from "@/components/ui/icons/slack";

export const CONNECTOR_IDS = ["linear", "github", "slack", "jira"] as const;

export type ConnectorId = (typeof CONNECTOR_IDS)[number];

export const connectorIdSchema = z.enum(CONNECTOR_IDS);

export type Connector = {
  name: string;
  description: string;
  category: string;
  website: string;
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
    icon: GitHubIcon,
    access: [],
  },
  slack: {
    name: "Slack",
    description:
      "Post updates to channels and get notified when something needs your attention.",
    category: "Messaging",
    website: "https://slack.com",
    icon: SlackIcon,
    access: [],
  },
  jira: {
    name: "Jira",
    description:
      "Sync issues, epics and sprints from your Jira projects and create tickets from your workspace.",
    category: "Issue tracking",
    website: "https://www.atlassian.com/software/jira",
    icon: JiraIcon,
    access: [],
  },
};

export const CONNECTOR_CHANNEL = "connectors";

export const connectorCallbackSchema = z.object({
  connector: connectorIdSchema,
  status: z.enum(["connected", "cancelled", "expired", "forbidden", "failed"]),
});

export type ConnectorCallback = z.infer<typeof connectorCallbackSchema>;

export type ConnectorCallbackStatus = ConnectorCallback["status"];

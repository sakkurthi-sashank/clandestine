import type { ComponentType, SVGProps } from "react";

import { GitHubIcon } from "@/components/ui/icons/github";
import { JiraIcon } from "@/components/ui/icons/jira";
import { LinearIcon } from "@/components/ui/icons/linear";
import { SlackIcon } from "@/components/ui/icons/slack";

export type ConnectorId = "linear" | "github" | "slack" | "jira";

export type Connector = {
  name: string;
  description: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const CONNECTORS: Record<ConnectorId, Connector> = {
  linear: {
    name: "Linear",
    description:
      "Sync issues, projects and cycles, and create new issues from your workspace.",
    icon: LinearIcon,
  },
  github: {
    name: "GitHub",
    description:
      "Link repositories, pull requests and issues to give your team full code context.",
    icon: GitHubIcon,
  },
  slack: {
    name: "Slack",
    description:
      "Post updates to channels and get notified when something needs your attention.",
    icon: SlackIcon,
  },
  jira: {
    name: "Jira",
    description:
      "Sync issues, epics and sprints from your Jira projects and create tickets from your workspace.",
    icon: JiraIcon,
  },
};

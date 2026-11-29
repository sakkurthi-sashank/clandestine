import {
  EyeIcon,
  GitPullRequestArrowIcon,
  type LucideIcon,
  MessageSquareIcon,
} from "lucide-react";
import { z } from "zod";

import type { ConnectorId } from "@/lib/connectors";
import { AGENT_IDS } from "@/lib/providers";

export type TriggerFieldKind = "text" | "list" | "boolean" | "choice";

export type TriggerField = {
  label: string;
  kind: TriggerFieldKind;
  placeholder?: string;
  options?: readonly string[];
  negated?: string;
};

export const TRIGGER_FIELDS = {
  repository: {
    label: "Repository",
    kind: "text",
    placeholder: "acme/web or acme/*",
  },
  baseBranch: { label: "Base branch", kind: "text", placeholder: "main" },
  author: { label: "Author", kind: "text", placeholder: "octocat" },
  collaborator: {
    label: "Author has write access",
    kind: "boolean",
    negated: "Author doesn't have write access",
  },
  bot: {
    label: "Author is a bot",
    kind: "boolean",
    negated: "Author isn't a bot",
  },
  draft: { label: "Draft", kind: "boolean", negated: "Not a draft" },
  labels: { label: "Labels", kind: "list", placeholder: "bug" },
  label: { label: "Added label", kind: "text", placeholder: "clandestine" },
  kind: {
    label: "On",
    kind: "choice",
    options: ["issue", "pull request"],
  },
  message: { label: "Message", kind: "text", placeholder: "deploy" },
  team: { label: "Team", kind: "text", placeholder: "ENG" },
  channel: { label: "Channel", kind: "text", placeholder: "eng-help" },
} as const satisfies Record<string, TriggerField>;

export type TriggerFieldId = keyof typeof TRIGGER_FIELDS;

export function getField(id: TriggerFieldId): TriggerField {
  return TRIGGER_FIELDS[id];
}

const TRIGGER_FIELD_IDS = Object.keys(TRIGGER_FIELDS) as [
  TriggerFieldId,
  ...TriggerFieldId[],
];

export const TRIGGER_OPERATORS = {
  is: { label: "is", kinds: ["text", "boolean", "choice"] },
  is_not: { label: "is not", kinds: ["text", "choice"] },
  contains: { label: "contains", kinds: ["text"] },
  includes: { label: "includes", kinds: ["list"] },
  excludes: { label: "doesn't include", kinds: ["list"] },
} as const satisfies Record<
  string,
  { label: string; kinds: readonly TriggerFieldKind[] }
>;

export type TriggerOperator = keyof typeof TRIGGER_OPERATORS;

const TRIGGER_OPERATOR_IDS = Object.keys(TRIGGER_OPERATORS) as [
  TriggerOperator,
  ...TriggerOperator[],
];

export function operatorsFor(field: TriggerFieldId) {
  const { kind } = TRIGGER_FIELDS[field];
  return TRIGGER_OPERATOR_IDS.filter((op) =>
    (TRIGGER_OPERATORS[op].kinds as readonly TriggerFieldKind[]).includes(kind),
  );
}

export const triggerFilterSchema = z.object({
  field: z.enum(TRIGGER_FIELD_IDS),
  op: z.enum(TRIGGER_OPERATOR_IDS),
  values: z
    .array(z.string().trim().min(1).max(200))
    .min(1, "Add at least one value.")
    .max(20),
});

export type TriggerFilter = z.infer<typeof triggerFilterSchema>;

export const triggerFiltersSchema = z.array(triggerFilterSchema).max(10);

export type TriggerEvent = {
  connector: ConnectorId;
  label: string;
  description: string;
  subject: string;
  direct: boolean;
  fields: readonly TriggerFieldId[];
  defaultFilters?: readonly TriggerFilter[];
};

const NOT_A_BOT: TriggerFilter = {
  field: "bot",
  op: "is",
  values: ["false"],
};

export const TRIGGER_EVENTS = {
  "github.review_requested": {
    connector: "github",
    label: "Review requested",
    description: "Someone comments @clandestine review on a pull request.",
    subject: "pull request",
    direct: true,
    fields: ["repository", "baseBranch", "author", "draft", "labels"],
  },
  "github.mention": {
    connector: "github",
    label: "Mentioned",
    description: "Someone mentions @clandestine in an issue or pull request.",
    subject: "thread",
    direct: true,
    fields: ["repository", "author", "kind", "labels", "message"],
  },
  "github.pull_request.opened": {
    connector: "github",
    label: "Pull request opened",
    description:
      "A pull request is opened, reopened or marked ready for review.",
    subject: "pull request",
    direct: false,
    fields: [
      "repository",
      "baseBranch",
      "author",
      "collaborator",
      "bot",
      "draft",
      "labels",
    ],
    defaultFilters: [
      NOT_A_BOT,
      { field: "draft", op: "is", values: ["false"] },
    ],
  },
  "github.pull_request.synchronize": {
    connector: "github",
    label: "Pull request updated",
    description: "New commits are pushed to a pull request.",
    subject: "pull request",
    direct: false,
    fields: [
      "repository",
      "baseBranch",
      "author",
      "collaborator",
      "bot",
      "draft",
      "labels",
    ],
    defaultFilters: [NOT_A_BOT],
  },
  "github.issues.opened": {
    connector: "github",
    label: "Issue opened",
    description: "Someone opens an issue.",
    subject: "issue",
    direct: false,
    fields: ["repository", "author", "collaborator", "bot", "labels"],
    defaultFilters: [NOT_A_BOT],
  },
  "github.labeled": {
    connector: "github",
    label: "Label added",
    description: "Someone adds a label to an issue or pull request.",
    subject: "thread",
    direct: false,
    fields: ["repository", "label", "kind", "author", "collaborator", "labels"],
    defaultFilters: [{ field: "collaborator", op: "is", values: ["true"] }],
  },
  "linear.agent_session.created": {
    connector: "linear",
    label: "Delegated or mentioned",
    description:
      "Someone assigns an issue to Clandestine or mentions it in Linear.",
    subject: "issue",
    direct: true,
    fields: ["team", "labels", "author", "message"],
  },
  "slack.app_mention": {
    connector: "slack",
    label: "Mentioned",
    description: "Someone mentions @Clandestine in a channel it's in.",
    subject: "thread",
    direct: true,
    fields: ["channel", "message"],
  },
} as const satisfies Record<string, TriggerEvent>;

export type TriggerEventId = keyof typeof TRIGGER_EVENTS;

export const TRIGGER_EVENT_IDS = Object.keys(TRIGGER_EVENTS) as [
  TriggerEventId,
  ...TriggerEventId[],
];

export const triggerEventIdSchema = z.enum(TRIGGER_EVENT_IDS);

export function getEvent(id: TriggerEventId): TriggerEvent {
  return TRIGGER_EVENTS[id];
}

export function eventFields(events: readonly TriggerEventId[]) {
  const [first, ...rest] = events.map((id) => getEvent(id).fields);
  return (first ?? []).filter((field) =>
    rest.every((fields) => fields.includes(field)),
  );
}

export const TRIGGER_ACCESS = {
  read: {
    label: "Read only",
    description: "Reads code and replies. Can't change anything on GitHub.",
    icon: EyeIcon,
  },
  comment: {
    label: "Can comment",
    description: "Can also comment on and review issues and pull requests.",
    icon: MessageSquareIcon,
  },
  push: {
    label: "Can push and open pull requests",
    description: "Can also push branches and open pull requests.",
    icon: GitPullRequestArrowIcon,
  },
} as const satisfies Record<
  string,
  { label: string; description: string; icon: LucideIcon }
>;

export type TriggerAccess = keyof typeof TRIGGER_ACCESS;

export const TRIGGER_ACCESS_IDS = Object.keys(TRIGGER_ACCESS) as [
  TriggerAccess,
  ...TriggerAccess[],
];

export const TRIGGER_TIME_LIMITS = [15, 30, 60] as const;

export const DEFAULT_TIME_LIMIT = 30;

export const TRIGGER_NAME_MAX_LENGTH = 60;

export const TRIGGER_INSTRUCTIONS_MAX_LENGTH = 10_000;

export type BuiltinOption = {
  name: string;
  label: string;
  description: string;
  note: string;
  events: readonly TriggerEventId[];
};

export type BuiltinTrigger = {
  connector: ConnectorId;
  name: string;
  summary: string;
  event: TriggerEventId;
  options: readonly BuiltinOption[];
  guards: Partial<Record<TriggerEventId, readonly TriggerFilter[]>>;
  access: TriggerAccess;
  instructions: string;
};

export const BUILTIN_TRIGGERS = {
  "github-review": {
    connector: "github",
    name: "Review pull requests",
    summary: "Reviews a pull request when someone asks for it.",
    event: "github.review_requested",
    options: [
      {
        name: "autoReview",
        label: "Review new pull requests automatically",
        description:
          "Also review pull requests when they're opened or marked ready for review.",
        note: "Automatic reviews skip drafts and pull requests opened by bots.",
        events: ["github.pull_request.opened"],
      },
    ],
    guards: {
      "github.pull_request.opened": [
        NOT_A_BOT,
        { field: "draft", op: "is", values: ["false"] },
      ],
    },
    access: "comment",
    instructions: [
      "Review this pull request.",
      "",
      "1. Read the description, check out the branch with `gh pr checkout`, and read the full diff against the base branch.",
      "2. Look for bugs, security problems, missing error handling, race conditions and behaviour changes the description doesn't mention. Check that tests cover the change.",
      "3. Post findings that belong to a specific line as inline review comments with `gh api`. Skip style nits a linter or formatter would catch.",
      "4. End with a short summary: what the change does, your findings ordered by severity, and whether it looks ready to merge.",
    ].join("\n"),
  },
  "github-mention": {
    connector: "github",
    name: "Respond to mentions",
    summary: "Does what's asked when someone mentions Clandestine.",
    event: "github.mention",
    options: [],
    guards: {},
    access: "push",
    instructions: [
      "Someone mentioned you on GitHub. Do what they asked.",
      "",
      "- If they asked a question, answer it from the code.",
      "- If they asked for a change, make it on a new branch, push it and open a pull request that links back to this thread. On a pull request, push to its branch instead when they ask you to fix something there.",
      "- If the request is unclear, ask one specific question instead of guessing.",
    ].join("\n"),
  },
  "linear-delegated": {
    connector: "linear",
    name: "Work on delegated issues",
    summary: "Works on issues assigned to Clandestine or that mention it.",
    event: "linear.agent_session.created",
    options: [],
    guards: {},
    access: "push",
    instructions: [
      "An issue in Linear was assigned to you, or you were mentioned on it. Work on it.",
      "",
      "- Find the repository the issue is about. Make the change on a new branch, push it and open a pull request whose description links the issue.",
      "- If you can't tell which repository or what to change, ask one specific question instead of guessing.",
    ].join("\n"),
  },
  "slack-mention": {
    connector: "slack",
    name: "Answer mentions",
    summary: "Answers questions and takes requests from Slack.",
    event: "slack.app_mention",
    options: [],
    guards: {},
    access: "push",
    instructions: [
      "Someone mentioned you in Slack. Do what they asked.",
      "",
      "- Answer questions directly. Slack is a chat, so keep replies short.",
      "- If they asked for a code change, make it on a new branch, push it and open a pull request, then reply with the link.",
    ].join("\n"),
  },
} as const satisfies Record<string, BuiltinTrigger>;

export type BuiltinTriggerKey = keyof typeof BUILTIN_TRIGGERS;

export const BUILTIN_TRIGGER_KEYS = Object.keys(BUILTIN_TRIGGERS) as [
  BuiltinTriggerKey,
  ...BuiltinTriggerKey[],
];

export const builtinTriggerKeySchema = z.enum(BUILTIN_TRIGGER_KEYS);

export function getBuiltin(key: BuiltinTriggerKey): BuiltinTrigger {
  return BUILTIN_TRIGGERS[key];
}

export function builtinEvents(
  key: BuiltinTriggerKey,
  options: Record<string, boolean>,
): TriggerEventId[] {
  const builtin = getBuiltin(key);
  return [
    builtin.event,
    ...builtin.options.flatMap((option) =>
      options[option.name] ? option.events : [],
    ),
  ];
}

export const repositorySchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
    "Enter a repository like acme/web.",
  )
  .refine(
    (value) => value.split("/").every((part) => part !== "." && part !== ".."),
    "Enter a repository like acme/web.",
  );

export const triggerSettingsSchema = z.object({
  filters: triggerFiltersSchema,
  instructions: z.string().trim().max(TRIGGER_INSTRUCTIONS_MAX_LENGTH),
  access: z.enum(TRIGGER_ACCESS_IDS),
  repository: repositorySchema.or(z.literal("")),
  maxMinutes: z.union(TRIGGER_TIME_LIMITS.map((value) => z.literal(value))),
  agent: z.enum(AGENT_IDS),
  providerId: z.string().nullable(),
});

export type TriggerSettings = z.infer<typeof triggerSettingsSchema>;

export const builtinTriggerInputSchema = triggerSettingsSchema.extend({
  options: z.record(z.string(), z.boolean()),
});

export const customTriggerInputSchema = triggerSettingsSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, "Give the trigger a name.")
    .max(TRIGGER_NAME_MAX_LENGTH),
  event: triggerEventIdSchema,
  instructions: z
    .string()
    .trim()
    .min(1, "Tell Clandestine what to do.")
    .max(TRIGGER_INSTRUCTIONS_MAX_LENGTH),
});

export function filterIssue(
  events: readonly TriggerEventId[],
  filters: readonly TriggerFilter[],
) {
  const fields = eventFields(events);
  for (const filter of filters) {
    if (!fields.includes(filter.field)) {
      return `${TRIGGER_FIELDS[filter.field].label} isn't available for this event.`;
    }
    if (!operatorsFor(filter.field).includes(filter.op)) {
      return `${TRIGGER_FIELDS[filter.field].label} can't use “${TRIGGER_OPERATORS[filter.op].label}”.`;
    }
    const field = getField(filter.field);
    if (
      field.kind === "boolean" &&
      (filter.values.length !== 1 ||
        !["true", "false"].includes(filter.values[0] ?? ""))
    ) {
      return `${field.label} must be Yes or No.`;
    }
    if (
      field.kind === "choice" &&
      filter.values.some((value) => !field.options?.includes(value))
    ) {
      return `Choose a valid value for ${field.label}.`;
    }
  }
  return null;
}

function formatValues(values: readonly string[]) {
  if (values.length <= 2) return values.join(" or ");
  return `${values.slice(0, 2).join(", ")} or ${values.length - 2} more`;
}

export function describeFilter({ field, op, values }: TriggerFilter) {
  const { label, kind, negated } = getField(field);
  if (kind === "boolean") {
    return values[0] === "true" ? label : (negated ?? `Not ${label}`);
  }
  return `${label} ${TRIGGER_OPERATORS[op].label} ${formatValues(values)}`;
}

export function describeEvents(events: readonly TriggerEventId[]) {
  const [first, ...rest] = events;
  if (!first) return "";
  const label = getEvent(first).label;
  return rest.length
    ? `${label} or ${rest.map((id) => getEvent(id).label.toLowerCase()).join(" or ")}`
    : label;
}

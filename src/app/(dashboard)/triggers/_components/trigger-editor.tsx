"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  ShieldIcon,
  WorkflowIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FieldLabelWithCount } from "@/components/field-label-with-count";
import { Note } from "@/components/note";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CONNECTOR_IDS, CONNECTORS } from "@/lib/connectors";
import { getErrorMessage } from "@/lib/errors";
import { AGENT_IDS, AGENTS, type AgentId } from "@/lib/providers";
import {
  DEFAULT_TIME_LIMIT,
  TRIGGER_ACCESS,
  TRIGGER_ACCESS_IDS,
  TRIGGER_EVENT_IDS,
  TRIGGER_INSTRUCTIONS_MAX_LENGTH,
  TRIGGER_NAME_MAX_LENGTH,
  TRIGGER_TIME_LIMITS,
  type TriggerEventId,
  builtinEvents,
  builtinTriggerInputSchema,
  customTriggerInputSchema,
  eventFields,
  getBuiltin,
  getEvent,
  triggerEventIdSchema,
} from "@/lib/triggers";
import { api } from "@/trpc/react";

import { IconTile } from "../../_components/icon-tile";
import {
  SettingsCard,
  SettingsSection,
} from "../../settings/_components/settings-section";
import { DeleteTriggerDialog } from "./delete-trigger-dialog";
import { FilterEditor } from "./filter-editor";
import { ResetTriggerDialog } from "./reset-trigger-dialog";
import { TriggerEditorSkeleton } from "./trigger-editor-skeleton";
import type { ProviderOption, Trigger, TriggersData } from "./types";

const builtinFormSchema = builtinTriggerInputSchema.extend({
  name: z.string(),
  event: triggerEventIdSchema,
});

const customFormSchema = customTriggerInputSchema.extend({
  options: z.record(z.string(), z.boolean()),
});

type FormValues = z.infer<typeof customFormSchema>;

function newTriggerValues(data: TriggersData): FormValues {
  const event =
    TRIGGER_EVENT_IDS.find(
      (id) =>
        !getEvent(id).direct && data.connected.includes(getEvent(id).connector),
    ) ?? "github.issues.opened";

  return {
    name: "",
    event,
    options: {},
    filters: [...(getEvent(event).defaultFilters ?? [])],
    instructions: "",
    access: "comment",
    repository: "",
    maxMinutes: DEFAULT_TIME_LIMIT,
    agent: "claude-code",
    providerId: null,
  };
}

function toValues(trigger: Trigger): FormValues {
  return {
    name: trigger.name,
    event: trigger.events[0] ?? "github.mention",
    options: trigger.options,
    filters: trigger.filters,
    instructions: trigger.instructions,
    access: trigger.access,
    repository: trigger.repository ?? "",
    maxMinutes: z
      .union(TRIGGER_TIME_LIMITS.map((value) => z.literal(value)))
      .catch(DEFAULT_TIME_LIMIT)
      .parse(trigger.maxMinutes),
    agent: trigger.agent,
    providerId: trigger.providerId,
  };
}

function providerValue(agent: AgentId, providerId: string | null) {
  return `${agent}:${providerId ?? ""}`;
}

function ProviderSelect({
  id,
  agent,
  providerId,
  providers,
  disabled,
  onChange,
}: {
  id: string;
  agent: AgentId;
  providerId: string | null;
  providers: ProviderOption[];
  disabled: boolean;
  onChange: (agent: AgentId, providerId: string | null) => void;
}) {
  return (
    <Select
      value={providerValue(agent, providerId)}
      disabled={disabled}
      onValueChange={(value) => {
        const [nextAgent = "claude-code", nextProvider = ""] = value.split(":");
        onChange(
          z.enum(AGENT_IDS).catch("claude-code").parse(nextAgent),
          nextProvider || null,
        );
      }}
    >
      <SelectTrigger id={id} className="w-full cursor-pointer sm:w-80">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {AGENT_IDS.map((agentId) => {
          const { name, icon: Icon } = AGENTS[agentId];
          const options = providers.filter((item) => item.agent === agentId);
          const fallback = options.find((item) => item.isDefault);

          return (
            <SelectGroup key={agentId}>
              <SelectLabel>{name}</SelectLabel>
              <SelectItem value={providerValue(agentId, null)}>
                <Icon />
                {fallback
                  ? `Default provider (${fallback.name})`
                  : "Default provider"}
              </SelectItem>
              {options.map((option) => (
                <SelectItem
                  key={option.id}
                  value={providerValue(agentId, option.id)}
                >
                  <Icon />
                  {option.name}
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}

function BaseInstructions({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex h-8 cursor-pointer items-center gap-1.5 rounded-md text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-3">
        <ChevronDownIcon
          strokeWidth={1.75}
          className="size-4 transition-transform duration-150 data-[open=true]:rotate-180"
          data-open={open}
        />
        Built-in instructions
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="bg-muted/40 text-muted-foreground mt-1 rounded-md border px-3 py-2 text-[13px] leading-5 whitespace-pre-line">
          {text}
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}

function TriggerForm({
  data,
  trigger,
}: {
  data: TriggersData;
  trigger: Trigger | null;
}) {
  const router = useRouter();
  const utils = api.useUtils();
  const builtinKey = trigger?.builtinKey ?? null;
  const builtin = builtinKey ? getBuiltin(builtinKey) : null;
  const disabled = !data.canManage;
  const [dialog, setDialog] = useState<"delete" | "reset" | null>(null);
  const [newValues] = useState(() => newTriggerValues(data));

  const form = useForm<FormValues>({
    resolver: zodResolver(builtin ? builtinFormSchema : customFormSchema),
    values: trigger ? toValues(trigger) : newValues,
  });

  const [event, options, filters, instructions, name, agent, providerId] =
    useWatch({
      control: form.control,
      name: [
        "event",
        "options",
        "filters",
        "instructions",
        "name",
        "agent",
        "providerId",
      ],
    });
  const events = builtinKey ? builtinEvents(builtinKey, options) : [event];
  const connectorId = getEvent(events[0] ?? event).connector;
  const connector = CONNECTORS[connectorId];
  const fields = eventFields(events);
  const guards = builtin
    ? builtin.options
        .filter((option) => options[option.name])
        .map((option) => option.note)
    : [];

  const onSaved = async (message: string) => {
    toast.success(message);
    await utils.triggers.list.invalidate();
  };
  const onError = (error: unknown) =>
    toast.error(getErrorMessage(error, "Couldn't save the trigger."));

  const saveBuiltin = api.triggers.saveBuiltin.useMutation({
    onSuccess: () => onSaved("Changes saved"),
    onError,
  });
  const create = api.triggers.create.useMutation({
    onSuccess: async (created) => {
      await onSaved(`${created.name} was created`);
      router.replace(`/triggers/${created.id}`);
    },
    onError,
  });
  const update = api.triggers.update.useMutation({
    onSuccess: () => onSaved("Changes saved"),
    onError,
  });
  const setEnabled = api.triggers.setEnabled.useMutation({
    onSuccess: (_, { enabled }) =>
      onSaved(`${trigger?.name ?? "Trigger"} is ${enabled ? "on" : "off"}`),
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't change the trigger.")),
  });

  const withHandle = (text: string) =>
    text.replace("@clandestine", data.githubHandle);

  const saving = saveBuiltin.isPending || create.isPending || update.isPending;
  const connected = data.connected.includes(connectorId);

  const submit = form.handleSubmit((values) => {
    const { workspaceId } = data;
    const onSuccess = () => form.reset(values);
    if (builtinKey) {
      saveBuiltin.mutate(
        { workspaceId, key: builtinKey, values },
        { onSuccess },
      );
    } else if (trigger?.id) {
      update.mutate({ workspaceId, id: trigger.id, values }, { onSuccess });
    } else {
      create.mutate({ workspaceId, values });
    }
  });

  const filterErrors = form.formState.errors.filters;
  const invalidRows = Array.isArray(filterErrors)
    ? filterErrors.flatMap((error, index) => (error ? [index] : []))
    : [];

  return (
    <>
      <div className="flex flex-col gap-4">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground -ml-2 cursor-pointer self-start"
          asChild
        >
          <Link href="/triggers">
            <ArrowLeftIcon strokeWidth={1.75} />
            Triggers
          </Link>
        </Button>
        <header className="flex items-start gap-3">
          <IconTile className="size-10">
            <connector.icon />
          </IconTile>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {trigger ? trigger.name : name.trim() || "New trigger"}
            </h1>
            <p className="text-muted-foreground text-sm leading-6">
              {builtin
                ? `${builtin.summary} Built in, so you can turn it off but not delete it.`
                : "Starts a session whenever its event happens and its conditions match."}
            </p>
          </div>
          {trigger && (
            <div className="flex h-10 shrink-0 items-center gap-2">
              <label
                htmlFor="trigger-enabled"
                className="text-muted-foreground hidden text-[13px] font-medium sm:inline"
              >
                {connected && trigger.enabled ? "On" : "Off"}
              </label>
              <Switch
                id="trigger-enabled"
                className="cursor-pointer"
                checked={connected && trigger.enabled}
                disabled={disabled || !connected || setEnabled.isPending}
                aria-label={`${trigger.enabled ? "Turn off" : "Turn on"} ${trigger.name}`}
                onCheckedChange={(enabled) =>
                  setEnabled.mutate({
                    workspaceId: data.workspaceId,
                    key: trigger.key,
                    enabled,
                  })
                }
              />
            </div>
          )}
        </header>
        {!connected && (
          <p className="bg-muted/40 text-muted-foreground flex flex-col gap-2 rounded-lg border px-4 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between">
            {connector.name} isn&apos;t connected, so this trigger can&apos;t
            run yet.
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 cursor-pointer self-start sm:self-auto"
              asChild
            >
              <Link href="/connectors">Connect {connector.name}</Link>
            </Button>
          </p>
        )}
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-8">
        <SettingsSection
          title="When"
          description="The event that starts a session."
        >
          <SettingsCard className="flex flex-col gap-5 p-4">
            {builtin ? (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">
                  {getEvent(builtin.event).label}
                </p>
                <p className="text-muted-foreground text-[13px]">
                  {withHandle(getEvent(builtin.event).description)}
                </p>
              </div>
            ) : (
              <>
                <Controller
                  name="name"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabelWithCount
                        htmlFor="trigger-name"
                        count={field.value.length}
                        max={TRIGGER_NAME_MAX_LENGTH}
                      >
                        Name
                      </FieldLabelWithCount>
                      <Input
                        {...field}
                        id="trigger-name"
                        placeholder="Triage new issues"
                        maxLength={TRIGGER_NAME_MAX_LENGTH}
                        disabled={disabled}
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  name="event"
                  control={form.control}
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="trigger-event">Event</FieldLabel>
                      <Select
                        value={field.value}
                        disabled={disabled}
                        onValueChange={(value) => {
                          const next = value as TriggerEventId;
                          const nextFields = getEvent(next).fields;
                          const kept = filters.filter((filter) =>
                            (nextFields as readonly string[]).includes(
                              filter.field,
                            ),
                          );
                          field.onChange(next);
                          if (getEvent(next).connector === "github") {
                            form.setValue("repository", "", {
                              shouldDirty: true,
                            });
                          }
                          form.setValue(
                            "filters",
                            kept.length
                              ? kept
                              : [...(getEvent(next).defaultFilters ?? [])],
                            { shouldDirty: true },
                          );
                        }}
                      >
                        <SelectTrigger
                          id="trigger-event"
                          className="w-full cursor-pointer sm:w-80"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CONNECTOR_IDS.map((connectorId) => (
                            <SelectGroup key={connectorId}>
                              <SelectLabel>
                                {CONNECTORS[connectorId].name}
                                {!data.connected.includes(connectorId) &&
                                  " · not connected"}
                              </SelectLabel>
                              {TRIGGER_EVENT_IDS.filter(
                                (id) => getEvent(id).connector === connectorId,
                              ).map((id) => {
                                const Icon = CONNECTORS[connectorId].icon;
                                return (
                                  <SelectItem key={id} value={id}>
                                    <Icon />
                                    {getEvent(id).label}
                                  </SelectItem>
                                );
                              })}
                            </SelectGroup>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldDescription className="text-[13px]">
                        {withHandle(getEvent(field.value).description)}
                        {getEvent(field.value).direct &&
                          " Only one trigger answers each request, and custom triggers go before built-in ones."}
                      </FieldDescription>
                    </Field>
                  )}
                />
              </>
            )}
            {builtin?.options.map((option) => (
              <Controller
                key={option.name}
                name={`options.${option.name}`}
                control={form.control}
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel htmlFor={`option-${option.name}`}>
                        {option.label}
                      </FieldLabel>
                      <FieldDescription className="text-[13px]">
                        {option.description}
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id={`option-${option.name}`}
                      className="cursor-pointer"
                      checked={field.value ?? false}
                      disabled={disabled}
                      onCheckedChange={field.onChange}
                    />
                  </Field>
                )}
              />
            ))}
          </SettingsCard>
        </SettingsSection>

        <SettingsSection
          title="Only if"
          description="Every condition has to match. Leave this empty to run on every event."
        >
          <SettingsCard className="flex flex-col gap-3 p-4">
            <Controller
              name="filters"
              control={form.control}
              render={({ field }) => (
                <FilterEditor
                  id="trigger-filter"
                  fields={fields}
                  value={field.value}
                  disabled={disabled}
                  invalidRows={invalidRows}
                  onChange={field.onChange}
                />
              )}
            />
            {invalidRows.length > 0 && (
              <p className="text-destructive text-[13px]">
                Add at least one value to each condition.
              </p>
            )}
            {(guards.length > 0 ||
              (getEvent(events[0] ?? event).direct &&
                connectorId === "github")) && (
              <p className="text-muted-foreground text-[13px]">
                {getEvent(events[0] ?? event).direct &&
                  connectorId === "github" &&
                  "Only people with write access to the repository can start a session. "}
                {guards.join(" ")}
              </p>
            )}
          </SettingsCard>
        </SettingsSection>

        <SettingsSection
          title="Instructions"
          description={
            builtin
              ? "Clandestine follows the built-in instructions. Add your own on top, like conventions to check or where to post."
              : "What Clandestine should do. The event's details, like the issue or pull request, are added for you."
          }
        >
          <SettingsCard className="flex flex-col gap-3 p-4">
            {trigger?.baseInstructions && (
              <BaseInstructions text={trigger.baseInstructions} />
            )}
            <Controller
              name="instructions"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabelWithCount
                    htmlFor="trigger-instructions"
                    count={instructions.length}
                    max={TRIGGER_INSTRUCTIONS_MAX_LENGTH}
                  >
                    {builtin ? "Additional instructions" : "Instructions"}
                  </FieldLabelWithCount>
                  <Textarea
                    {...field}
                    id="trigger-instructions"
                    rows={8}
                    maxLength={TRIGGER_INSTRUCTIONS_MAX_LENGTH}
                    placeholder={
                      builtin
                        ? "Optional. For example: flag any change to the billing code."
                        : "Read the issue, find the cause, and open a pull request with a fix and a test."
                    }
                    disabled={disabled}
                    aria-invalid={fieldState.invalid}
                    className="min-h-40 text-[13px] leading-5"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </SettingsCard>
        </SettingsSection>

        <SettingsSection
          title="Run with"
          description="The agent, its access and how long it can take."
        >
          <SettingsCard className="flex flex-col gap-6 p-4">
            <Field>
              <FieldLabel htmlFor="trigger-provider">Agent</FieldLabel>
              <ProviderSelect
                id="trigger-provider"
                agent={agent}
                providerId={providerId}
                providers={data.providers}
                disabled={disabled}
                onChange={(agent, providerId) => {
                  form.setValue("agent", agent, { shouldDirty: true });
                  form.setValue("providerId", providerId, {
                    shouldDirty: true,
                  });
                }}
              />
              {!data.providers.some((provider) => provider.agent === agent) && (
                <FieldDescription className="text-[13px]">
                  Sessions can&apos;t start until there&apos;s a{" "}
                  {AGENTS[agent].name} provider.{" "}
                  <Link href="/settings/providers">Add one</Link>
                </FieldDescription>
              )}
            </Field>

            <Controller
              name="access"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel id="trigger-access-label">
                    GitHub access
                  </FieldLabel>
                  <RadioGroup
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={disabled}
                    aria-labelledby="trigger-access-label"
                    className="gap-2"
                  >
                    {TRIGGER_ACCESS_IDS.map((access) => {
                      const {
                        label,
                        description,
                        icon: Icon,
                      } = TRIGGER_ACCESS[access];
                      return (
                        <FieldLabel
                          key={access}
                          htmlFor={`trigger-access-${access}`}
                          className="cursor-pointer"
                        >
                          <Field
                            orientation="horizontal"
                            className="hover:bg-accent/40 rounded-md transition-colors duration-150"
                          >
                            <Icon
                              strokeWidth={1.75}
                              className="text-muted-foreground mt-0.5 size-4 shrink-0"
                            />
                            <FieldContent>
                              <FieldTitle className="text-[13px]">
                                {label}
                              </FieldTitle>
                              <FieldDescription className="text-[13px]">
                                {description}
                              </FieldDescription>
                            </FieldContent>
                            <RadioGroupItem
                              value={access}
                              id={`trigger-access-${access}`}
                            />
                          </Field>
                        </FieldLabel>
                      );
                    })}
                  </RadioGroup>
                </Field>
              )}
            />

            {connectorId !== "github" && (
              <Controller
                name="repository"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="trigger-repository">
                      Repository
                    </FieldLabel>
                    <Input
                      {...field}
                      id="trigger-repository"
                      placeholder="acme/web"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={disabled}
                      aria-invalid={fieldState.invalid}
                      className="sm:w-80"
                    />
                    {fieldState.invalid ? (
                      <FieldError errors={[fieldState.error]} />
                    ) : (
                      <FieldDescription className="text-[13px]">
                        Cloned before the agent starts. Leave it empty and the
                        agent picks from the repositories Clandestine can
                        access.
                      </FieldDescription>
                    )}
                  </Field>
                )}
              />
            )}

            <Controller
              name="maxMinutes"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="trigger-time-limit">
                    Time limit
                  </FieldLabel>
                  <Select
                    value={String(field.value)}
                    disabled={disabled}
                    onValueChange={(value) => field.onChange(Number(value))}
                  >
                    <SelectTrigger
                      id="trigger-time-limit"
                      className="w-full cursor-pointer sm:w-40"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TRIGGER_TIME_LIMITS.map((minutes) => (
                        <SelectItem key={minutes} value={String(minutes)}>
                          {minutes} minutes
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription className="text-[13px]">
                    The agent stops and reports back when it runs out of time.
                  </FieldDescription>
                </Field>
              )}
            />
          </SettingsCard>
        </SettingsSection>

        {data.canManage && (
          <div className="bg-layout/95 sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-2 border-t px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
            {form.formState.isDirty && (
              <p className="text-muted-foreground mr-auto text-[13px]">
                Unsaved changes
              </p>
            )}
            <Button
              type="button"
              variant="ghost"
              className="cursor-pointer"
              disabled={saving}
              onClick={() =>
                trigger ? form.reset() : router.push("/triggers")
              }
            >
              {trigger ? "Discard" : "Cancel"}
            </Button>
            <Button
              type="submit"
              className="cursor-pointer"
              disabled={trigger !== null && !form.formState.isDirty}
              loading={saving || create.isSuccess}
            >
              {trigger ? "Save changes" : "Create trigger"}
            </Button>
          </div>
        )}
      </form>

      {!data.canManage && (
        <Note icon={ShieldIcon}>
          Only workspace owners and admins can change triggers.
        </Note>
      )}

      {data.canManage && trigger && (
        <SettingsSection title="Danger zone">
          <SettingsCard className="border-destructive/40 flex flex-col gap-3 border-dashed p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">
                {builtinKey ? "Reset to default" : "Delete trigger"}
              </p>
              <p className="text-muted-foreground text-sm">
                {builtinKey
                  ? "Put the conditions, instructions and settings back the way Clandestine ships them."
                  : "Stop this trigger and remove it. Past sessions stay in Sessions."}
              </p>
            </div>
            {builtinKey ? (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 cursor-pointer self-start sm:self-auto"
                disabled={!trigger.customized}
                onClick={() => setDialog("reset")}
              >
                Reset to default
              </Button>
            ) : (
              <Button
                variant="destructive"
                size="sm"
                className="shrink-0 cursor-pointer self-start sm:self-auto"
                onClick={() => setDialog("delete")}
              >
                Delete trigger
              </Button>
            )}
          </SettingsCard>
          {builtinKey ? (
            <ResetTriggerDialog
              workspaceId={data.workspaceId}
              trigger={{ key: builtinKey, name: trigger.name }}
              open={dialog === "reset"}
              onOpenChange={(open) => setDialog(open ? "reset" : null)}
            />
          ) : (
            trigger.id && (
              <DeleteTriggerDialog
                workspaceId={data.workspaceId}
                trigger={{ id: trigger.id, name: trigger.name }}
                open={dialog === "delete"}
                onOpenChange={(open) => setDialog(open ? "delete" : null)}
              />
            )
          )}
        </SettingsSection>
      )}
    </>
  );
}

export function TriggerEditor({ triggerKey }: { triggerKey: string | null }) {
  const list = api.triggers.list.useQuery();

  if (list.isPending) return <TriggerEditorSkeleton />;

  if (list.error) {
    return (
      <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        {getErrorMessage(list.error, "Couldn't load this trigger.")}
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
  if (!data) return null;

  const trigger = triggerKey
    ? (data.triggers.find((item) => item.key === triggerKey) ?? null)
    : null;

  if ((triggerKey && !trigger) || (!triggerKey && !data.canManage)) {
    return (
      <Empty className="flex-none border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <WorkflowIcon strokeWidth={1.75} />
          </EmptyMedia>
          <EmptyTitle>
            {triggerKey
              ? "This trigger doesn't exist"
              : "You can't add triggers"}
          </EmptyTitle>
          <EmptyDescription>
            {triggerKey
              ? "It may have been deleted. Your other triggers are still on the Triggers page."
              : "Only workspace owners and admins can add triggers."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" className="cursor-pointer" asChild>
            <Link href="/triggers">Back to triggers</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <TriggerForm key={trigger?.key ?? "new"} data={data} trigger={trigger} />
  );
}

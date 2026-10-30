"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
import { getErrorMessage } from "@/lib/errors";
import {
  WORKSPACE_NAME_MAX_LENGTH,
  workspaceNameSchema,
} from "@/lib/schemas/workspace";
import { api } from "@/trpc/react";

import { SettingsCard, SettingsSection } from "./settings-section";

const schema = z.object({ name: workspaceNameSchema });

export function WorkspaceNameForm({
  workspace,
  canEdit,
}: {
  workspace: { id: string; name: string };
  canEdit: boolean;
}) {
  const utils = api.useUtils();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    values: { name: workspace.name },
  });

  const update = api.workspace.update.useMutation({
    onSuccess: async () => {
      await utils.workspace.invalidate();
      toast.success("Workspace name updated");
    },
    onError: (error) =>
      form.setError("name", {
        message: getErrorMessage(error, "Couldn't update the workspace name."),
      }),
  });

  const name = useWatch({ control: form.control, name: "name" });

  return (
    <SettingsSection
      title="Workspace"
      description="How your workspace appears in the sidebar and in invitations."
    >
      <SettingsCard>
        <form
          onSubmit={form.handleSubmit((values) =>
            update.mutate({ workspaceId: workspace.id, name: values.name }),
          )}
          noValidate
        >
          <div className="p-4">
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="settings-workspace-name">
                    Name
                  </FieldLabel>
                  <div className="flex items-center gap-3">
                    <WorkspaceAvatar
                      id={workspace.id}
                      name={name || workspace.name}
                      className="size-9 rounded-lg text-sm"
                    />
                    <Input
                      {...field}
                      id="settings-workspace-name"
                      autoComplete="organization"
                      maxLength={WORKSPACE_NAME_MAX_LENGTH}
                      disabled={!canEdit || update.isPending}
                      aria-invalid={fieldState.invalid}
                    />
                  </div>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </div>
          <div className="bg-muted/40 flex min-h-13 items-center justify-between gap-4 border-t px-4 py-2.5">
            <p className="text-muted-foreground text-sm">
              {canEdit
                ? `Up to ${WORKSPACE_NAME_MAX_LENGTH} characters.`
                : "Only owners and admins can rename the workspace."}
            </p>
            {canEdit && (
              <Button
                type="submit"
                size="sm"
                disabled={!form.formState.isDirty}
                loading={update.isPending}
              >
                Save
              </Button>
            )}
          </div>
        </form>
      </SettingsCard>
    </SettingsSection>
  );
}

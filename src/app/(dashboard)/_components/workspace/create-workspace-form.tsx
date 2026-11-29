"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useEnterWorkspace } from "@/hooks/use-enter-workspace";
import { getErrorMessage } from "@/lib/errors";
import {
  WORKSPACE_NAME_MAX_LENGTH,
  createWorkspaceSchema,
  type CreateWorkspaceInput,
} from "@/lib/schemas/workspace";
import { api } from "@/trpc/react";

export function CreateWorkspaceForm({
  onCreated,
  actions,
}: {
  onCreated: (workspace: { id: string | null; name: string }) => void;
  actions?: React.ReactNode;
}) {
  const form = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "" },
  });

  const enterWorkspace = useEnterWorkspace();
  const createWorkspace = api.workspace.create.useMutation({
    onSuccess: async ({ id }, { name }) => {
      await enterWorkspace();
      onCreated({ id, name });
    },
    onError: (error) =>
      form.setError("name", {
        message: getErrorMessage(error, "Couldn't create the workspace."),
      }),
  });

  return (
    <form
      onSubmit={form.handleSubmit((values) => createWorkspace.mutate(values))}
      noValidate
    >
      <FieldGroup>
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="workspace-name">Workspace name</FieldLabel>
              <Input
                {...field}
                id="workspace-name"
                autoFocus
                autoComplete="organization"
                maxLength={WORKSPACE_NAME_MAX_LENGTH}
                placeholder="Acme Inc."
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>
                  Usually your company or team name. You can change it later.
                </FieldDescription>
              )}
            </Field>
          )}
        />
        <Field orientation="horizontal" className="justify-end">
          {actions}
          <Button type="submit" loading={createWorkspace.isPending}>
            Create workspace
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}

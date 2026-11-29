"use client";

import { CheckIcon, ChevronsUpDown, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
import { useEnterWorkspace } from "@/hooks/use-enter-workspace";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { CreateWorkspaceDialog } from "../workspace/create-workspace-dialog";

export function WorkspaceSwitcher() {
  const { isMobile, setOpenMobile } = useSidebar();
  const [createOpen, setCreateOpen] = useState(false);
  const { data } = api.workspace.list.useQuery();

  const enterWorkspace = useEnterWorkspace();
  const setActive = api.workspace.setActive.useMutation({
    onSuccess: enterWorkspace,
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't switch workspace.")),
  });

  const workspaces = data?.workspaces ?? [];
  const current = workspaces.find(({ id }) => id === data?.activeWorkspaceId);

  if (!current) return null;

  const closeMobile = () => isMobile && setOpenMobile(false);

  return (
    <SidebarMenu className="flex-1">
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              disabled={setActive.isPending}
              tooltip={current.name}
              className="text-sidebar-foreground hover:bg-sidebar-accent/60 data-[state=open]:bg-sidebar-accent cursor-pointer gap-2 pl-1.5 text-[13px] font-medium transition-[width,height,padding,color,background-color] duration-150 group-data-[collapsible=icon]:p-1.5!"
            >
              <WorkspaceAvatar
                id={current.id}
                name={current.name}
                className="size-5 rounded-[5px] text-[11px]"
              />
              <span className="truncate">{current.name}</span>
              <ChevronsUpDown
                strokeWidth={1.75}
                className="text-sidebar-foreground/50 size-4"
              />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="start"
            sideOffset={4}
            className="w-(--radix-dropdown-menu-trigger-width) min-w-60"
          >
            <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
              Workspaces
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              {workspaces.map((workspace) => (
                <DropdownMenuItem
                  key={workspace.id}
                  disabled={setActive.isPending}
                  className="cursor-pointer"
                  onSelect={() => {
                    closeMobile();
                    if (workspace.id !== current.id) {
                      setActive.mutate({ workspaceId: workspace.id });
                    }
                  }}
                >
                  <WorkspaceAvatar
                    id={workspace.id}
                    name={workspace.name}
                    className="size-5 rounded-[5px] text-[11px]"
                  />
                  <span className="truncate">{workspace.name}</span>
                  {workspace.id === current.id && (
                    <CheckIcon className="ml-auto" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={() => setCreateOpen(true)}
            >
              <PlusIcon />
              Create workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

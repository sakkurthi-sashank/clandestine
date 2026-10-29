"use client";

import { PanelLeftClose } from "lucide-react";

import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useModKey } from "@/hooks/use-mod-key";

export function SidebarToggle() {
  const { isMobile, toggleSidebar } = useSidebar();
  const modKey = useModKey();

  if (isMobile) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Collapse sidebar"
          className="text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground ring-sidebar-ring flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md outline-hidden transition-colors group-data-[collapsible=icon]:hidden focus-visible:ring-2"
        >
          <PanelLeftClose strokeWidth={1.75} className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        Collapse sidebar <Kbd>{modKey}B</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

export function SidebarExpandArea() {
  const { toggleSidebar } = useSidebar();

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={toggleSidebar}
      aria-label="Expand sidebar"
      className="-mt-4 hidden flex-1 cursor-e-resize group-data-[collapsible=icon]:block"
    />
  );
}

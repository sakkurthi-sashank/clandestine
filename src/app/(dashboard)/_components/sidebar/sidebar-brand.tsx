"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { BrandLogo, BrandMark } from "@/components/brand-logo";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useModKey } from "@/hooks/use-mod-key";

export function SidebarBrand() {
  const { isMobile, toggleSidebar } = useSidebar();
  const modKey = useModKey();

  return (
    <div className="flex h-8 items-center justify-between pl-1.5 group-data-[collapsible=icon]:pl-0">
      <Link
        href="/"
        aria-label="Go to home"
        className="focus-visible:ring-ring/50 inline-flex rounded-sm outline-none group-data-[collapsible=icon]:hidden focus-visible:ring-3"
      >
        <BrandLogo width={106} height={25} />
      </Link>
      {!isMobile && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="group/toggle text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground ring-sidebar-ring flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md outline-hidden transition-colors focus-visible:ring-2"
            >
              <BrandMark className="hidden size-5 group-data-[collapsible=icon]:block group-data-[collapsible=icon]:group-hover/toggle:hidden" />
              <PanelLeftClose
                strokeWidth={1.75}
                className="size-4 group-data-[collapsible=icon]:hidden"
              />
              <PanelLeftOpen
                strokeWidth={1.75}
                className="hidden size-4 group-data-[collapsible=icon]:group-hover/toggle:block"
              />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">
            Toggle sidebar <Kbd>{modKey}B</Kbd>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

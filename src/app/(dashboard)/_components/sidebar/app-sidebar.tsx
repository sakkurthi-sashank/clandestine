"use client";

import type * as React from "react";

import { NavMain } from "./nav-main";
import { NavSearch } from "./nav-search";
import { NavUser } from "./nav-user";
import { SidebarExpandArea, SidebarToggle } from "./sidebar-toggle";
import { WorkspaceSwitcher } from "./workspace-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bookmark,
  Cable,
  Cpu,
  HelpCircle,
  LayoutGrid,
  MessageSquare,
  Settings,
  SquareTerminal,
  Users,
  Workflow,
} from "lucide-react";

const topNavItems = [
  {
    title: "Dashboard",
    href: "/",
    icon: LayoutGrid,
  },
  {
    title: "Sessions",
    href: "/sessions",
    icon: SquareTerminal,
  },
  {
    title: "Activity",
    href: "/activity",
    icon: Activity,
  },
  {
    title: "Triggers",
    href: "/triggers",
    icon: Workflow,
  },
  {
    title: "Connectors",
    href: "/connectors",
    icon: Cable,
  },
];

const bottomNavItems = [
  {
    title: "Help",
    href: "/help",
    icon: HelpCircle,
  },
  {
    title: "Feedback",
    href: "/feedback",
    icon: MessageSquare,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

const searchItems = [
  ...topNavItems,
  ...bottomNavItems,
  {
    title: "Members",
    href: "/settings/members",
    icon: Users,
  },
  {
    title: "Providers",
    href: "/settings/providers",
    icon: Cpu,
  },
  {
    title: "Memory",
    href: "/settings/memory",
    icon: Bookmark,
  },
];

function isActive(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();

  const withActiveState = (items: typeof topNavItems) =>
    items.map((item) => ({ ...item, active: isActive(item.href, pathname) }));

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="gap-3 pt-3">
        <div className="flex items-center gap-1">
          <WorkspaceSwitcher />
          <SidebarToggle />
        </div>
        <NavSearch items={searchItems} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={withActiveState(topNavItems)} />
        <SidebarExpandArea />
      </SidebarContent>
      <SidebarFooter>
        <NavMain className="p-0" items={withActiveState(bottomNavItems)} />
        <SidebarSeparator className="group-data-[collapsible=icon]:mx-0 data-horizontal:w-auto" />
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

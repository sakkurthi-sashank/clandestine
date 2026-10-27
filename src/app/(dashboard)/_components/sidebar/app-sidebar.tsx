"use client";

import * as React from "react";

import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  Cable,
  HelpCircle,
  LayoutGrid,
  MessageSquare,
  Settings,
  Workflow,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";
import { Separator } from "@/components/ui/separator";

const topNavItems = [
  {
    title: "Dashboard",
    href: "/",
    icon: LayoutGrid,
  },
  {
    title: "Workflows",
    href: "/workflows",
    icon: Workflow,
  },
  {
    title: "Prompt Library",
    href: "/prompts",
    icon: BookOpenText,
  },
  {
    title: "Connectors",
    href: "/integrations",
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

function isActive(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();

  const withActiveState = (items: typeof topNavItems) =>
    items.map((item) => ({ ...item, active: isActive(item.href, pathname) }));

  return (
    <Sidebar collapsible="none" {...props}>
      <SidebarHeader className="p-3">
        <Link
          href="/"
          aria-label="Go to home"
          className="focus-visible:ring-ring/50 inline-flex w-fit rounded-sm outline-none focus-visible:ring-3"
        >
          <BrandLogo width={130} height={20} />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={withActiveState(topNavItems)} />
      </SidebarContent>
      <SidebarFooter>
        <NavMain className="p-0" items={withActiveState(bottomNavItems)} />
        <Separator />
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}

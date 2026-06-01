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
import { FolderKanban, Home, MessageSquareText } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const data = {
  navMain: [
    {
      title: "Home",
      href: "/",
      icon: Home,
    },
    {
      title: "Project",
      href: "/project",
      icon: FolderKanban,
    },
    {
      title: "Prompt Library",
      href: "/prompt-library",
      icon: MessageSquareText,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();

  const dataWithActiveStates = {
    ...data,
    navMain: data.navMain.map((item) => ({
      ...item,
      active: item.href === pathname,
    })),
  };

  return (
    <Sidebar collapsible="none" {...props}>
      <SidebarHeader className="p-3">
        <BrandLogo width={130} height={20} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={dataWithActiveStates.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}

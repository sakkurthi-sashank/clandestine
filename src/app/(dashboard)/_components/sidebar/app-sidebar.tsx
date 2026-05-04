"use client";

import * as React from "react";

import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import { FolderKanban, Home } from "lucide-react";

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
      <SidebarContent>
        <NavMain items={dataWithActiveStates.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}

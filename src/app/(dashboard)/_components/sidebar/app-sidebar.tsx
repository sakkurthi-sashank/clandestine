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
import { Images, LayoutDashboard, TextQuote } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";

const data = {
  navMain: [
    {
      title: "Dashboard",
      href: "/",
      icon: LayoutDashboard,
    },
    {
      title: "Assets",
      href: "/assets",
      icon: Images,
    },
    {
      title: "Prompts",
      href: "/prompts",
      icon: TextQuote,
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
        <Link
          href="/"
          aria-label="Go to home"
          className="focus-visible:ring-ring/50 inline-flex w-fit rounded-sm outline-none focus-visible:ring-3"
        >
          <BrandLogo width={130} height={20} />
        </Link>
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

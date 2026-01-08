"use client";

import * as React from "react";

import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import {
  IconAlignLeft,
  IconFile,
  IconFolder,
  IconJumpRope,
  IconPlug,
  IconSearch,
} from "@tabler/icons-react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";

const data = {
  navMain: [
    {
      title: "Search Chat",
      href: "/search",
      icon: IconSearch,
      active: false,
    },
    {
      title: "Files & Collections",
      href: "/files",
      icon: IconFolder,
      active: false,
    },
    {
      title: "Integrations",
      href: "/integrations",
      icon: IconPlug,
      active: false,
    },
    {
      title: "Prompts Library",
      href: "/prompts",
      icon: IconAlignLeft,
      active: false,
    },
    {
      title: "Workflows",
      href: "/workflows",
      icon: IconJumpRope,
      active: false,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const { theme } = useTheme();

  const appLogo =
    theme && theme === "light" ? "/logo-dark.png" : "/logo-light.png";

  const appLogoSmall =
    theme && theme === "light"
      ? "/logo-dark-cropped.png"
      : "/logo-light-cropped.png";

  const dataWithActiveStates = {
    ...data,
    navMain: data.navMain.map((item) => ({
      ...item,
      active: item.href === pathname,
    })),
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="flex h-(--header-height) w-full flex-row items-center justify-between border-b p-0 px-2.5">
        <Link href="/" className="group-data-[collapsible=icon]:hidden">
          <Image src={appLogo} width={100} height={30} alt="Predli" />
        </Link>
        <div className="relative hidden w-full items-center justify-center group-data-[collapsible=icon]:flex">
          <Image
            src={appLogoSmall}
            width={24}
            height={24}
            alt="Predli"
            className="aspect-square object-contain group-hover:opacity-0"
          />
          <SidebarTrigger className="absolute opacity-0 group-hover:opacity-100" />
        </div>
        <SidebarTrigger className="-ml-1 group-data-[collapsible=icon]:hidden" />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={dataWithActiveStates.navMain} />
      </SidebarContent>
      <SidebarFooter className="border-t">
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}

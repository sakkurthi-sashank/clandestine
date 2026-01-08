"use client";

import { IconDots, IconEdit, type Icon } from "@tabler/icons-react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavMain({
  items,
}: {
  items: {
    title: string;
    href: string;
    icon?: Icon;
    active?: boolean;
  }[];
}) {
  const router = useRouter();

  const chats = [
    { title: "Hello AI", href: "/chat/1", active: false },
    { title: "GPT vs Gemuni", href: "/chat/2", active: false },
    { title: "Web Development Roadmap", href: "/chat/3", active: false },
  ];

  return (
    <>
      <SidebarGroup className="mt-2">
        <SidebarGroupContent className="flex flex-col">
          <Button
            variant="default"
            size="sm"
            className="flex w-full px-3"
            onClick={() => router.push("/")}
          >
            <span className="group-data-[collapsible=icon]:hidden">
              New Chat
            </span>
            <IconEdit className="size-4" />
          </Button>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup>
        <SidebarGroupLabel>Main</SidebarGroupLabel>
        <SidebarGroupContent className="flex flex-col">
          <SidebarMenu>
            {items.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  className={cn(
                    "flex w-full cursor-pointer flex-row-reverse items-center justify-between group-data-[collapsible=icon]:justify-center",
                  )}
                  tooltip={item.title}
                  isActive={item.active}
                  onClick={() => router.push(item.href)}
                >
                  {item.icon && <item.icon />}
                  <span className="group-data-[collapsible=icon]:hidden">
                    {item.title}
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup className="group-data-[collapsible=icon]:hidden">
        <SidebarGroupLabel>Your Chats</SidebarGroupLabel>
        <SidebarGroupContent className="flex flex-col">
          <SidebarMenu>
            {chats.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between",
                  )}
                  tooltip={item.title}
                  isActive={item.active}
                  onClick={() => router.push(item.href)}
                >
                  <span>{item.title}</span>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="opacity-70 hover:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconDots className="size-4" />
                  </Button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  );
}

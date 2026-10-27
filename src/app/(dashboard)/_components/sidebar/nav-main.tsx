"use client";

import { type LucideIcon } from "lucide-react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useRouter } from "next/navigation";

export function NavMain({
  items,
  className,
}: {
  items: {
    title: string;
    href: string;
    icon?: LucideIcon;
    active?: boolean;
  }[];
  className?: string;
}) {
  const router = useRouter();

  return (
    <SidebarGroup className={className}>
      <SidebarGroupContent className="flex flex-col">
        <SidebarMenu className="gap-1">
          {items.map((item) => {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  className="cursor-pointer"
                  tooltip={item.title}
                  isActive={item.active}
                  onClick={() => router.push(item.href)}
                >
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

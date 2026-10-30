"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const navItemClassName =
  "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-foreground gap-2.5 text-[13px] font-medium transition-[width,height,padding,color,background-color] duration-150 [&>svg]:text-sidebar-foreground/60 [&>svg]:transition-colors hover:[&>svg]:text-sidebar-foreground data-[active=true]:[&>svg]:text-sidebar-foreground";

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
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarGroup className={className}>
      <SidebarGroupContent className="flex flex-col">
        <SidebarMenu className="gap-0.5">
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                tooltip={item.title}
                isActive={item.active}
                className={navItemClassName}
              >
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  onClick={() => isMobile && setOpenMobile(false)}
                >
                  {item.icon && <item.icon strokeWidth={1.75} />}
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

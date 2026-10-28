"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { type LucideIcon, Moon, Search, Sun } from "lucide-react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useModKey } from "@/hooks/use-mod-key";

export function NavSearch({
  items,
}: {
  items: { title: string; href: string; icon?: LucideIcon }[];
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { isMobile, setOpenMobile } = useSidebar();
  const modKey = useModKey();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((open) => !open);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const run = (action: () => void) => {
    setOpen(false);
    if (isMobile) setOpenMobile(false);
    action();
  };

  const isDark = resolvedTheme === "dark";

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            tooltip={{
              children: (
                <>
                  Search <Kbd>{modKey}K</Kbd>
                </>
              ),
            }}
            onClick={() => setOpen(true)}
            className="border-sidebar-border bg-sidebar-accent/30 text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground [&>svg]:text-sidebar-foreground/60 cursor-pointer gap-2.5 border px-1.75 text-[13px] font-medium transition-[width,height,padding,color,background-color] duration-150 group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-[7px]!"
          >
            <Search strokeWidth={1.75} />
            <span>Search</span>
            <Kbd className="bg-sidebar-accent text-sidebar-foreground/60 ml-auto">
              {modKey}K
            </Kbd>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search"
        description="Jump to a page or run a command"
      >
        <Command>
          <CommandInput placeholder="Search pages and commands…" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Pages">
              {items.map((item) => (
                <CommandItem
                  key={item.href}
                  className="cursor-pointer"
                  value={item.title}
                  onSelect={() => run(() => router.push(item.href))}
                >
                  {item.icon && <item.icon />}
                  {item.title}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Preferences">
              <CommandItem
                className="cursor-pointer"
                onSelect={() => run(() => setTheme(isDark ? "light" : "dark"))}
              >
                {isDark ? <Sun /> : <Moon />}
                Switch to {isDark ? "light" : "dark"} theme
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

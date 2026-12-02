"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { PageHeader } from "../_components/page-header";

const TABS = [
  { href: "/settings", label: "General" },
  { href: "/settings/members", label: "Members" },
  { href: "/settings/providers", label: "Providers" },
  { href: "/settings/memory", label: "Memory" },
];

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 md:px-6">
        <div className="flex flex-col gap-6">
          <PageHeader
            title="Settings"
            description="Manage your workspace, its members, providers and memory."
          />
          <Tabs value={pathname}>
            <TabsList
              variant="line"
              className="h-10 w-full justify-start gap-5 border-b p-0"
            >
              {TABS.map((tab) => (
                <TabsTrigger
                  key={tab.href}
                  value={tab.href}
                  asChild
                  className="flex-none px-0 group-data-horizontal/tabs:after:bottom-[-1px]"
                >
                  <Link href={tab.href}>{tab.label}</Link>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        {children}
      </div>
    </main>
  );
}

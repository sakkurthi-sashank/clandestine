"use client";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "./_components/sidebar/app-sidebar";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { WorkspaceGate } from "./_components/workspace/workspace-gate";

const isSidebarOpen = () =>
  typeof document === "undefined" ||
  !document.cookie.includes("sidebar_state=false");

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/signin");
    }
  }, [isPending, session, router]);

  if (isPending) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  return (
    <WorkspaceGate>
      <SidebarProvider
        defaultOpen={isSidebarOpen()}
        className="bg-sidebar h-svh min-h-svh overflow-hidden md:p-1.5"
        style={
          {
            "--sidebar-width": "16rem",
            "--sidebar-width-mobile": "16rem",
          } as React.CSSProperties
        }
      >
        <AppSidebar
          variant="sidebar"
          className="bg-sidebar h-full group-data-[side=left]:border-r-0"
        />
        <SidebarInset className="md:bg-sidebar border-border/50 h-full min-h-0 overflow-hidden border md:rounded-xl">
          <div className="bg-layout flex min-h-full flex-1 flex-col overflow-hidden md:rounded-lg">
            <div className="sticky top-0 z-40 mt-2 flex items-center px-3 md:hidden">
              <SidebarTrigger className="size-8" />
            </div>
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </WorkspaceGate>
  );
}

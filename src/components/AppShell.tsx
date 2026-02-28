import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileTabBar } from "@/components/MobileTabBar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isPublicRoute = location.pathname === "/auth" || location.pathname === "/logout" || location.pathname === "/onboarding";

  if (isPublicRoute) {
    return <div className="min-h-svh w-full">{children}</div>;
  }

  return (
    <SidebarProvider>
        <div className="min-h-svh flex w-full overflow-x-hidden">
        <AppSidebar />
        <SidebarInset className="min-w-0 overflow-x-hidden">
          <div className="pb-20 md:pb-0 overflow-x-hidden overflow-y-auto min-w-0">{children}</div>
        </SidebarInset>
      </div>
      <MobileTabBar />
    </SidebarProvider>
  );
}

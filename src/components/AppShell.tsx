import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isPublicRoute = location.pathname === "/auth" || location.pathname === "/logout" || location.pathname === "/onboarding";

  // Public routes should be full-screen without the app navigation.
  // This also avoids any confusion where the user sees the sidebar but cannot open/close it on /auth.
  if (isPublicRoute) {
    return <div className="min-h-svh w-full">{children}</div>;
  }

  return (
    <SidebarProvider>
      <div className="min-h-svh flex w-full">
        <AppSidebar />
        <SidebarInset>{children}</SidebarInset>
      </div>
    </SidebarProvider>
  );
}

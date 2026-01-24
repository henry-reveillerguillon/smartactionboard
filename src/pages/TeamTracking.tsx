import { Navigate } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { TeamManagementCard } from "@/components/TeamManagementCard";

export default function TeamTracking() {
  const { user, profile, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();

  const isManager = !roleLoading && role === "manager";

  if (!authLoading && !user) return <Navigate to="/auth" replace />;
  if (!roleLoading && role !== "manager") return <Navigate to="/" replace />;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Équipe"
        subtitle="Gestion des membres et assignations"
        left={<SidebarTrigger className="mt-0.5" />}
      />

      <main className="px-5 py-6 space-y-4">
        {user?.id ? <TeamManagementCard managerUserId={user.id} defaultStoreId={profile?.store_id ?? null} /> : null}
      </main>
    </div>
  );
}

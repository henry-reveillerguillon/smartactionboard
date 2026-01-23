import { useAuth } from "@/hooks/useAuth";
import { Navigate, useLocation } from "react-router-dom";

export function RequireOnboarding({ children }: { children: JSX.Element }) {
  const { profile, loading } = useAuth();
  const location = useLocation();

  // Keep behavior consistent with RequireAuth while auth/profile is initializing.
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }

  // Never block the onboarding/auth routes themselves.
  if (location.pathname === "/auth" || location.pathname === "/onboarding") {
    return children;
  }

  const isOnboarded = Boolean(profile?.onboarding_completed_at);

  if (!isOnboarded) {
    return <Navigate to="/onboarding" replace state={{ from: location }} />;
  }

  return children;
}

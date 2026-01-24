import { useEffect } from "react";
import { Navigate } from "react-router-dom";

import { useAuth } from "@/hooks/useAuth";

/**
 * Force sign-out then send the user to /auth.
 * Useful to guarantee a clean "not connected" state (especially on the published domain).
 */
export default function Logout() {
  const { signOut } = useAuth();

  useEffect(() => {
    void signOut();
  }, [signOut]);

  return <Navigate to="/auth" replace />;
}

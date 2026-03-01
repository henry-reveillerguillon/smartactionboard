import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "next-themes";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Stats from "./pages/Stats";
import Profile from "./pages/Profile";
import SiegeStats from "./pages/SiegeStats";
import SiegeTeam from "./pages/SiegeTeam";

import Stores from "./pages/Stores";
import Notifications from "./pages/Notifications";
import HelpCenter from "./pages/HelpCenter";
import Logout from "./pages/Logout";
import NotFound from "./pages/NotFound";
import { Navigate } from "react-router-dom";
import { RequireAuth } from "@/components/RequireAuth";
import { RequireRole } from "@/components/RequireRole";
import { RequireOnboarding } from "@/components/RequireOnboarding";
import Onboarding from "./pages/Onboarding";

const queryClient = new QueryClient();

const PageTransition = ({ children }: { children: ReactNode }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.12, ease: "linear" }}
    style={{ willChange: "opacity" }}
  >
    {children}
  </motion.div>
);

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
      <Routes location={location} key={location.pathname}>
        <Route path="/auth" element={<PageTransition><Auth /></PageTransition>} />
        <Route path="/logout" element={<PageTransition><Logout /></PageTransition>} />
        <Route
          path="/onboarding"
          element={
            <PageTransition>
              <RequireAuth>
                <Onboarding />
              </RequireAuth>
            </PageTransition>
          }
        />

        <Route
          path="/"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <Index />
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/stats"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <Stats />
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/profile"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <Profile />
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route path="/team" element={<Navigate to="/stores" replace />} />

        <Route
          path="/stores"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <RequireRole allowedRoles={["manager"]}>
                    <Stores />
                  </RequireRole>
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />

        <Route path="/siege" element={<Navigate to="/" replace />} />
        <Route path="/siege-stores" element={<Navigate to="/" replace />} />

        <Route
          path="/siege-team"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <RequireRole allowedRoles={["siege"]}>
                    <SiegeTeam />
                  </RequireRole>
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />

        <Route
          path="/siege-stats"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <RequireRole allowedRoles={["siege"]}>
                    <SiegeStats />
                  </RequireRole>
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />

        <Route
          path="/notifications"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <Notifications />
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/help"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <HelpCenter />
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="*"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <NotFound />
                </RequireOnboarding>
              </RequireAuth>
            </PageTransition>
          }
        />
      </Routes>
  );
};

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="novaretail-theme">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppShell>
              <AnimatedRoutes />
            </AppShell>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;

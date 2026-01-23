import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Stats from "./pages/Stats";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import RoleRequests from "./pages/RoleRequests";
import NotFound from "./pages/NotFound";
import { RequireAuth } from "@/components/RequireAuth";
import { RequireOnboarding } from "@/components/RequireOnboarding";
import Onboarding from "./pages/Onboarding";

const queryClient = new QueryClient();

const PageTransition = ({ children }: { children: ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    transition={{ duration: 0.18, ease: "easeOut" }}
  >
    {children}
  </motion.div>
);

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/auth" element={<PageTransition><Auth /></PageTransition>} />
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
        {/* /notifications kept for now (placeholder). */}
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
        <Route
          path="/role-requests"
          element={
            <PageTransition>
              <RequireAuth>
                <RequireOnboarding>
                  <RoleRequests />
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
    </AnimatePresence>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AnimatedRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

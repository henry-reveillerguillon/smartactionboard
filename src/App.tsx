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
import Stores from "./pages/Stores";
import StoreDetail from "./pages/StoreDetail";
import NotFound from "./pages/NotFound";
import { RequireAuth } from "@/components/RequireAuth";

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
          path="/"
          element={
            <PageTransition>
              <RequireAuth>
                <Index />
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/stats"
          element={
            <PageTransition>
              <RequireAuth>
                <Stats />
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/notifications"
          element={
            <PageTransition>
              <RequireAuth>
                <Notifications />
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/profile"
          element={
            <PageTransition>
              <RequireAuth>
                <Profile />
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/stores"
          element={
            <PageTransition>
              <RequireAuth>
                <Stores />
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="/stores/:storeId"
          element={
            <PageTransition>
              <RequireAuth>
                <StoreDetail />
              </RequireAuth>
            </PageTransition>
          }
        />
        <Route
          path="*"
          element={
            <PageTransition>
              <RequireAuth>
                <NotFound />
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

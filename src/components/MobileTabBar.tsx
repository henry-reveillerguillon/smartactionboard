import { Home, BarChart3, Bell, UserRound, CheckCircle2, HelpCircle } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useUserRole } from "@/hooks/useUserRole";
import { useUnreadNotificationsCount } from "@/hooks/useNotifications";
import { useTodayActionCount } from "@/hooks/useTodayActionCount";
import { useAuth } from "@/hooks/useAuth";

export function MobileTabBar() {
  const { flags } = useFeatureFlags();
  const { role, loading: roleLoading } = useUserRole();
  const { count: unreadCount } = useUnreadNotificationsCount();
  const { profile, loading: authLoading } = useAuth();
  const { count: todayActionCount, allDone: todayAllDone } = useTodayActionCount();

  const isSiege = !roleLoading && role === "siege";

  const profileLabel = authLoading
    ? "…"
    : [profile?.first_name, profile?.last_name]
        .map(s => (s ?? "").trim())
        .filter(Boolean)
        .join(" ") || "Profil";

  const tabs = [
    { to: "/", icon: Home, label: "Accueil", show: true, badge: todayActionCount },
    { to: "/stats", icon: BarChart3, label: "Historique", show: flags.feature_history && !isSiege },
    { to: "/notifications", icon: Bell, label: "Notifs", show: flags.in_app_notifications_enabled, badge: unreadCount },
    { to: "/help", icon: HelpCircle, label: "Aide", show: false },
    { to: "/profile", icon: UserRound, label: profileLabel, show: true },
  ].filter((t) => t.show);

  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 border-t border-border bg-card/95 backdrop-blur-md safe-bottom md:hidden">
      <div className="flex items-stretch justify-around">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === "/"}
            className="relative flex flex-1 flex-col items-center gap-0.5 py-2 text-muted-foreground transition-colors"
            activeClassName="text-primary"
          >
            <div className="relative">
              <tab.icon className="h-5 w-5" />
              {tab.to === "/" && todayAllDone ? (
                <CheckCircle2 className="absolute -top-1 -right-2 h-4 w-4 text-success" />
              ) : (tab.badge ?? 0) > 0 ? (
                <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                  {tab.badge! > 99 ? "99+" : tab.badge}
                </span>
              ) : null}
            </div>
            <span className="text-[10px] font-medium truncate max-w-[64px]">{tab.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

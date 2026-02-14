import { Home, BarChart3, User, Users, Store, Bell, Building2, LogOut, Sparkles, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { NavLink } from "@/components/NavLink";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUnreadNotificationsCount } from "@/hooks/useNotifications";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

type MenuItem = {
  title: string;
  url: string;
  icon: typeof Home;
  show?: boolean;
  badge?: number;
};

function NavItem({ item, closeOnMobile }: { item: MenuItem; closeOnMobile: () => void }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild>
        <NavLink
          to={item.url}
          end={item.url === "/"}
          onClick={closeOnMobile}
          className="group/nav flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-sidebar-foreground/70 transition-all duration-200 hover:bg-primary/8 hover:text-sidebar-foreground"
          activeClassName="bg-primary/10 text-primary font-semibold shadow-[inset_3px_0_0_0_hsl(var(--primary))] hover:bg-primary/12"
        >
          <item.icon className="h-[18px] w-[18px] shrink-0 transition-colors" />
          <span className="flex-1 truncate">{item.title}</span>
          {(item.badge ?? 0) > 0 && (
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {item.badge! > 99 ? "99+" : item.badge}
            </span>
          )}
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/70 transition-all duration-200 hover:bg-primary/8 hover:text-sidebar-foreground w-full"
    >
      {isDark ? <Sun className="h-[18px] w-[18px] shrink-0" /> : <Moon className="h-[18px] w-[18px] shrink-0" />}
      <span className="truncate">{isDark ? "Mode clair" : "Mode sombre"}</span>
    </button>
  );
}

export function AppSidebar() {
  const { role, loading } = useUserRole();
  const { isMobile, setOpenMobile } = useSidebar();
  const { count: unreadCount } = useUnreadNotificationsCount();
  const { flags: featureFlags } = useFeatureFlags();
  const { user, profile } = useAuth();

  const avatarUrl = (profile as any)?.avatar_url as string | null;
  const displayName = (() => {
    const fn = (profile?.first_name ?? "").trim();
    if (fn) return fn;
    return user?.email?.split("@")[0] ?? "Profil";
  })();
  const initials =
    [profile?.first_name, profile?.last_name]
      .filter(Boolean)
      .map((n) => n!.charAt(0).toUpperCase())
      .join("") ||
    (user?.email?.charAt(0).toUpperCase() ?? "?");

  const isSiegeRole = !loading && role === "siege";

  const navItems: MenuItem[] = [
    { title: "Tableau de bord", url: "/", icon: Home, show: true },
    {
      title: "Historique",
      url: "/stats",
      icon: BarChart3,
      show: featureFlags.feature_history && !isSiegeRole,
    },
    {
      title: "Notifications",
      url: "/notifications",
      icon: Bell,
      show: featureFlags.in_app_notifications_enabled,
      badge: unreadCount,
    },
  ];

  const siegeItems: MenuItem[] = [
    {
      title: "Performance réseau",
      url: "/siege-stats",
      icon: BarChart3,
      show: isSiegeRole,
    },
    {
      title: "Gestion des équipes",
      url: "/siege-team",
      icon: Users,
      show: isSiegeRole,
    },
  ];

  const managerItems: MenuItem[] = [
    {
      title: "Gestion magasin",
      url: "/stores",
      icon: Store,
      show: !loading && role === "manager",
    },
  ];


  const isManager = !loading && role === "manager";
  const isSiege = isSiegeRole;
  const showManagerGroup = isManager || managerItems.some((i) => i.show);
  const showSiegeGroup = isSiege || siegeItems.some((i) => i.show);

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const roleLabel = role === "siege" ? "Siège" : role === "manager" ? "Manager" : "Équipe";

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarContent className="px-3 pt-6">
        {/* Brand header */}
        <div className="mb-6 flex items-center gap-2.5 px-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <p className="text-sm font-bold text-sidebar-foreground tracking-tight">NovaRetail</p>
            <p className="text-[10px] font-medium uppercase tracking-widest text-sidebar-foreground/40">
              Smart Action Board
            </p>
          </div>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
            Principal
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {navItems
                .filter((i) => i.show)
                .map((item) => (
                  <NavItem key={item.url} item={item} closeOnMobile={closeOnMobile} />
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {showManagerGroup && (
          <>
            <div className="my-3 mx-3">
              <Separator className="bg-sidebar-border/60" />
            </div>
            <SidebarGroup>
              <SidebarGroupLabel className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                Manager
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="space-y-0.5">
                  {managerItems
                    .filter((i) => i.show)
                    .map((item) => (
                      <NavItem key={item.url} item={item} closeOnMobile={closeOnMobile} />
                    ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        {showSiegeGroup && (
          <>
            <div className="my-3 mx-3">
              <Separator className="bg-sidebar-border/60" />
            </div>
            <SidebarGroup>
              <SidebarGroupLabel className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                Siège
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="space-y-0.5">
                  {siegeItems
                    .filter((i) => i.show)
                    .map((item) => (
                      <NavItem key={item.url} item={item} closeOnMobile={closeOnMobile} />
                    ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      {/* User footer */}
      <SidebarFooter className="border-t border-sidebar-border/60 p-3 space-y-2">
        {/* Dark mode toggle */}
        <ThemeToggle />

        {/* Notifications shortcut */}
        <NavLink
          to="/notifications"
          onClick={closeOnMobile}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/70 transition-all duration-200 hover:bg-primary/8 hover:text-sidebar-foreground w-full"
          activeClassName="bg-primary/10 text-primary font-semibold"
        >
          <Bell className="h-[18px] w-[18px] shrink-0" />
          <span className="flex-1 truncate">Notifications</span>
          {(unreadCount ?? 0) > 0 && (
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </NavLink>

        <NavLink
          to="/profile"
          onClick={closeOnMobile}
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all duration-200 hover:bg-primary/8"
          activeClassName="bg-primary/10"
        >
          <Avatar className="h-8 w-8 border border-sidebar-border">
            <AvatarImage src={avatarUrl ?? undefined} alt={displayName} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-sidebar-foreground truncate">{displayName}</p>
            <p className="text-[11px] text-sidebar-foreground/50">{roleLabel}</p>
          </div>
        </NavLink>
      </SidebarFooter>
    </Sidebar>
  );
}

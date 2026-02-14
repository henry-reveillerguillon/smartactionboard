import { Home, BarChart3, User, Users, Store, Bell, Building2 } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
  useSidebar,
} from "@/components/ui/sidebar";

type MenuItem = {
  title: string;
  url: string;
  icon: typeof Home;
  show?: boolean;
};

export function AppSidebar() {
  const { role, loading } = useUserRole();
  const { isMobile, setOpenMobile } = useSidebar();
  const { count: unreadCount } = useUnreadNotificationsCount();
  const { flags: featureFlags } = useFeatureFlags();

  const navItems: MenuItem[] = [
    { title: "Tableau de bord", url: "/", icon: Home, show: true },
    { title: !loading && role === "siege" ? "Performance réseau" : "Performance", url: "/stats", icon: BarChart3, show: featureFlags.feature_history },
    { title: "Notifications", url: "/notifications", icon: Bell, show: true },
    { title: "Profil", url: "/profile", icon: User, show: true },
  ];

  const managerItems: MenuItem[] = [
    {
      title: "Équipe",
      url: "/team",
      icon: Users,
      show: !loading && role === "manager",
    },
    {
      title: "Gestion magasin",
      url: "/stores",
      icon: Store,
      show: !loading && role === "manager",
    },
  ];

  const siegeItems: MenuItem[] = [
    {
      title: "Vue d'ensemble",
      url: "/siege",
      icon: Building2,
      show: !loading && role === "siege",
    },
    {
      title: "Magasins",
      url: "/siege-stores",
      icon: Store,
      show: !loading && role === "siege",
    },
  ];

  const isManager = !loading && role === "manager";
  const isSiege = !loading && role === "siege";
  const showManagerGroup = isManager || managerItems.some((i) => i.show);
  const showSiegeGroup = isSiege || siegeItems.some((i) => i.show);

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems
                .filter((i) => i.show)
                .map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        onClick={closeOnMobile}
                        className="hover:bg-sidebar-accent/60"
                        activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      >
                        <item.icon className="h-4 w-4" />
                        <span className="flex-1">{item.title}</span>
                        {item.url === "/notifications" && unreadCount > 0 ? (
                          <Badge variant="secondary">{unreadCount > 99 ? "99+" : unreadCount}</Badge>
                        ) : null}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {showManagerGroup ? (
          <>
            <Separator className="my-2" />
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center justify-between">
                <span>Manager</span>
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {managerItems
                    .filter((i) => i.show)
                    .map((item) => (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild>
                          <NavLink
                            to={item.url}
                            onClick={closeOnMobile}
                            className="hover:bg-sidebar-accent/60"
                            activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          >
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        ) : null}

        {showSiegeGroup ? (
          <>
            <Separator className="my-2" />
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center justify-between">
                <span>Siège</span>
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {siegeItems
                    .filter((i) => i.show)
                    .map((item) => (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild>
                          <NavLink
                            to={item.url}
                            onClick={closeOnMobile}
                            className="hover:bg-sidebar-accent/60"
                            activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          >
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        ) : null}
      </SidebarContent>
    </Sidebar>
  );
}

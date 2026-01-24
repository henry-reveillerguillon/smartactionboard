import { Home, BarChart3, User, ShieldCheck, Users, Store } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useUserRole } from "@/hooks/useUserRole";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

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

  const navItems: MenuItem[] = [
    { title: "Accueil", url: "/", icon: Home, show: true },
    { title: "Statistiques", url: "/stats", icon: BarChart3, show: true },
    { title: "Profil", url: "/profile", icon: User, show: true },
  ];

  const managerItems: MenuItem[] = [
    {
      title: "Gestion de rôle",
      url: "/role-management",
      icon: ShieldCheck,
      show: !loading && role === "manager",
    },
    {
      title: "Suivi équipe",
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

  const showManagerGroup = managerItems.some((i) => i.show);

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
                        <span>{item.title}</span>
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
                <Badge variant="secondary">Manager</Badge>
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
      </SidebarContent>
    </Sidebar>
  );
}

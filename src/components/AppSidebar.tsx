import { Home, BarChart3, User, ShieldCheck, Users, Store, ChevronDown } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useUserRole } from "@/hooks/useUserRole";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";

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
  const location = useLocation();

  const navItems: MenuItem[] = [
    { title: "Accueil", url: "/", icon: Home, show: true },
    { title: "Statistiques", url: "/stats", icon: BarChart3, show: true },
    { title: "Profil", url: "/profile", icon: User, show: true },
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
  const showManagerGroup = isManager || managerItems.some((i) => i.show);

  const equipeGroupActive = useMemo(
    () => location.pathname === "/team" || location.pathname === "/role-management",
    [location.pathname],
  );
  const [equipeOpen, setEquipeOpen] = useState(equipeGroupActive);

  // Garde le groupe ouvert si on navigue vers une page enfant.
  useEffect(() => {
    if (equipeGroupActive) setEquipeOpen(true);
  }, [equipeGroupActive]);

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
                  {isManager ? (
                    <Collapsible open={equipeOpen} onOpenChange={setEquipeOpen}>
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            className="hover:bg-sidebar-accent/60"
                            isActive={equipeGroupActive}
                            type="button"
                          >
                            <Users className="h-4 w-4" />
                            <span>Équipe</span>
                            <ChevronDown
                              className={
                                "ml-auto h-4 w-4 text-sidebar-foreground/60 transition-transform " +
                                (equipeOpen ? "rotate-180" : "")
                              }
                            />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <div className="mt-1 pl-4">
                            <SidebarMenu>
                              <SidebarMenuItem>
                                <SidebarMenuButton asChild>
                                  <NavLink
                                    to="/team"
                                    onClick={closeOnMobile}
                                    className="hover:bg-sidebar-accent/60"
                                    activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                  >
                                    <Users className="h-4 w-4" />
                                    <span>Suivi équipe</span>
                                  </NavLink>
                                </SidebarMenuButton>
                              </SidebarMenuItem>

                              <SidebarMenuItem>
                                <SidebarMenuButton asChild>
                                  <NavLink
                                    to="/role-management"
                                    onClick={closeOnMobile}
                                    className="hover:bg-sidebar-accent/60"
                                    activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                  >
                                    <ShieldCheck className="h-4 w-4" />
                                    <span>Gestion de rôle</span>
                                  </NavLink>
                                </SidebarMenuButton>
                              </SidebarMenuItem>
                            </SidebarMenu>
                          </div>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  ) : null}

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

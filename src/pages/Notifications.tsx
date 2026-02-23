import { useMemo } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { RefreshButton } from "@/components/RefreshButton";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNotifications } from "@/hooks/useNotifications";
import { toast } from "@/hooks/use-toast";

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Notifications() {
  const { notifications, loading, unreadCount, markAsRead, markAllAsRead, refetch } = useNotifications();

  const hasAny = notifications.length > 0;
  const subtitle = useMemo(() => {
    if (loading) return "Chargement…";
    if (!hasAny) return "Aucune notification";
    return unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : "Tout est à jour";
  }, [hasAny, loading, unreadCount]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Notifications"
        subtitle={subtitle}
        left={<SidebarTrigger className="mt-0.5 hidden md:flex" />}
        right={
          <div className="flex items-center gap-1">
            <RefreshButton onClick={() => refetch()} loading={loading} />
            <Button
              size="sm"
              variant="secondary"
              disabled={loading || unreadCount === 0}
              className="shrink-0 whitespace-nowrap"
              onClick={async () => {
                try {
                  await markAllAsRead();
                  toast({ title: "OK", description: "Toutes les notifications ont été marquées comme lues." });
                } catch (e) {
                  console.error(e);
                  toast({ title: "Échec", description: "Impossible de marquer tout comme lu." });
                }
              }}
            >
              <CheckCheck className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Tout marquer comme lu</span>
              <span className="sm:hidden">Tout lu</span>
            </Button>
          </div>
        }
      />

      <main className="px-4 sm:px-6 py-6 overflow-x-hidden">
        <Card className="rounded-2xl border border-border bg-card p-5 overflow-hidden">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Bell className="w-4 h-4 text-primary" />
            </div>
            <h2 className="font-semibold text-foreground">Centre de notifications</h2>
            {unreadCount > 0 ? (
              <Badge variant="secondary" className="ml-auto">
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            ) : null}
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>
          ) : !hasAny ? (
            <p className="mt-4 text-sm text-muted-foreground">Tu n’as aucune notification pour l’instant.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {notifications.map((n) => (
                <div key={n.id} className={"rounded-xl border border-border p-4 " + (n.read ? "opacity-70" : "")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{n.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
                      <p className="mt-2 text-xs text-muted-foreground">{formatWhen(n.created_at)}</p>
                    </div>

                    {!n.read ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await markAsRead(n.id);
                          } catch (e) {
                            console.error(e);
                            toast({ title: "Échec", description: "Impossible de marquer comme lu." });
                          }
                        }}
                      >
                        <Check className="mr-2 h-4 w-4" />
                        Lu
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

import { useMemo } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { motion } from "framer-motion";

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

      <main className="px-4 sm:px-6 py-6 overflow-x-hidden max-w-3xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="overflow-hidden border-border">
            <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground text-sm">Centre de notifications</h3>
              </div>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-xs font-semibold tabular-nums">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Badge>
              )}
            </div>

            {loading ? (
              <div className="p-6">
                <p className="text-sm text-muted-foreground">Chargement…</p>
              </div>
            ) : !hasAny ? (
              <div className="py-12 text-center">
                <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-muted flex items-center justify-center">
                  <Bell className="w-7 h-7 text-muted-foreground" />
                </div>
                <p className="font-medium text-foreground">Aucune notification</p>
                <p className="text-sm text-muted-foreground mt-1">Tu n'as aucune notification pour l'instant.</p>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl p-4 transition-colors hover:bg-muted/30 ${
                      n.read ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                          )}
                          <p className="text-sm font-semibold text-foreground truncate">{n.title}</p>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
                        <p className="mt-2 text-xs text-muted-foreground">{formatWhen(n.created_at)}</p>
                      </div>

                      {!n.read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="shrink-0 text-xs h-8"
                          onClick={async () => {
                            try {
                              await markAsRead(n.id);
                            } catch (e) {
                              console.error(e);
                              toast({ title: "Échec", description: "Impossible de marquer comme lu." });
                            }
                          }}
                        >
                          <Check className="mr-1.5 h-3.5 w-3.5" />
                          Lu
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </motion.div>
      </main>
    </div>
  );
}

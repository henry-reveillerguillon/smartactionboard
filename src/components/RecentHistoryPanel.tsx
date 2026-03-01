import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import type { Action } from "@/types/action";

interface RecentHistoryPanelProps {
  actions: Action[];
  /** Number of past days to show (default 7) */
  days?: number;
  /** Called when a day card is clicked */
  onDayClick?: (day: string) => void;
  /** Currently selected day key (yyyy-MM-dd) */
  selectedDay?: string | null;
  /** Footer link */
  footerLabel?: string;
  onFooterClick?: () => void;
  /** Hide revenue badges */
  hideRevenue?: boolean;
}

export function RecentHistoryPanel({
  actions,
  days = 7,
  onDayClick,
  selectedDay,
  footerLabel,
  onFooterClick,
  hideRevenue = false,
}: RecentHistoryPanelProps) {
  const todayKey = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  const dayKeys = useMemo(() => {
    const today = new Date();
    const keys: string[] = [];
    for (let i = 0; i < days; i++) {
      keys.push(format(subDays(today, i), "yyyy-MM-dd"));
    }
    return keys;
  }, [days]);

  const doneByDay = useMemo(() => {
    const map = new Map<string, { revenue: number; done: number; total: number }>();
    for (const a of actions) {
      const day = (a.day ?? "").slice(0, 10);
      if (!day) continue;
      const row = map.get(day) ?? { revenue: 0, done: 0, total: 0 };
      row.total += 1;
      if (a.status === "done" || a.status === "rejected") {
        row.done += 1;
        row.revenue += typeof a.revenue_impact === "number" ? a.revenue_impact : 0;
      }
      map.set(day, row);
    }
    return map;
  }, [actions]);

  const formatDayFull = (day: string) => {
    if (day === todayKey) return "Aujourd'hui";
    return format(new Date(day), "EEEE d MMMM", { locale: fr });
  };

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">Historique récent</h2>
      <div className="space-y-2 lg:max-h-[calc(100vh-280px)] lg:overflow-y-auto lg:pr-2">
        {dayKeys.map((day) => {
          const agg = doneByDay.get(day) ?? { revenue: 0, done: 0, total: 0 };
          const isToday = day === todayKey;
          const isSelected = day === selectedDay;
          return (
            <Card
              key={day}
              onClick={() => onDayClick?.(day)}
              className={`rounded-xl border bg-card p-3 transition-all cursor-pointer hover:border-primary/50 ${
                isSelected
                  ? "border-primary ring-1 ring-primary/20 bg-primary/5"
                  : isToday
                    ? "border-primary/30 bg-primary/5"
                    : "border-border"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground capitalize">
                    {formatDayFull(day)}
                  </p>
                  {agg.total > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {agg.done}/{agg.total} action{agg.total !== 1 ? "s" : ""} terminée{agg.done !== 1 ? "s" : ""}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground/60 italic">
                      Aucune tâche planifiée
                    </p>
                  )}
                </div>
                {!hideRevenue && agg.total > 0 ? (
                  <Badge
                    variant={agg.revenue > 0 ? "default" : "outline"}
                    className="text-xs font-bold shrink-0"
                  >
                    +{agg.revenue}€
                  </Badge>
                ) : !hideRevenue && agg.total === 0 ? (
                  <span className="text-xs text-muted-foreground/40 shrink-0">—</span>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>
      {footerLabel && onFooterClick && (
        <Button variant="outline" size="sm" className="w-full text-xs" onClick={onFooterClick}>
          {footerLabel}
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      )}
    </section>
  );
}

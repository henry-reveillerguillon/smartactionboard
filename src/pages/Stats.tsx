import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import { useActions } from "@/hooks/useActions";
import { useMemo, useState, useEffect } from "react";
import ActionCard from "@/components/ActionCard";
import ActionDetail from "@/components/ActionDetail";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, RotateCcw, ChevronLeft, ChevronRight, History } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RecentHistoryPanel } from "@/components/RecentHistoryPanel";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { motion } from "framer-motion";
import type { Action } from "@/types/action";

export default function Stats() {
  const { role, loading: roleLoading } = useUserRole();
  const { flags: featureFlags } = useFeatureFlags();
  const navigate = useNavigate();
  const { actions, loading, updateActionStatus } = useActions();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<Action | null>(null);

  useEffect(() => {
    if (roleLoading) return;
    if (role === "siege") navigate("/siege-stats", { replace: true });
  }, [roleLoading, role, navigate]);

  const todayKey = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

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

  const performance = useMemo(() => {
    const today = new Date();
    const todayGain = doneByDay.get(todayKey)?.revenue ?? 0;
    const days: string[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = subDays(today, i);
      days.push(format(d, "yyyy-MM-dd"));
    }
    const series = days.map((key) => ({
      label: key.slice(5),
      value: doneByDay.get(key)?.revenue ?? 0,
    }));
    return { todayGain, series, days };
  }, [doneByDay, todayKey]);

  const displayDay = selectedDay ?? todayKey;
  const displayActions = useMemo(
    () => actions.filter((a) => (a.day ?? "").slice(0, 10) === displayDay),
    [actions, displayDay],
  );

  const formatDayFull = (day: string) => {
    if (day === todayKey) return "Aujourd'hui";
    const d = new Date(day);
    return format(d, "EEEE d MMMM", { locale: fr });
  };

  const dayAgg = doneByDay.get(displayDay) ?? { revenue: 0, done: 0, total: 0 };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Historique"
        subtitle="Jour par jour"
        left={<SidebarTrigger className="mt-0.5 hidden md:flex" />}
      />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-5 pb-8 space-y-5">
        {/* ─── Mobile day picker ─── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="lg:hidden space-y-3">
          <div className="flex items-center justify-between">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2 text-sm font-semibold capitalize">
                  <CalendarIcon className="w-4 h-4 text-primary" />
                  {formatDayFull(displayDay)}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={new Date(displayDay)}
                  onSelect={(date) => {
                    if (date) setSelectedDay(format(date, "yyyy-MM-dd"));
                  }}
                  disabled={(date) => {
                    const d = format(date, "yyyy-MM-dd");
                    return !performance.days.includes(d);
                  }}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={performance.days.indexOf(displayDay) <= 0}
                onClick={() => {
                  const idx = performance.days.indexOf(displayDay);
                  if (idx > 0) setSelectedDay(performance.days[idx - 1]);
                }}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={displayDay === todayKey}
                onClick={() => {
                  const idx = performance.days.indexOf(displayDay);
                  if (idx < performance.days.length - 1) setSelectedDay(performance.days[idx + 1]);
                }}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              {selectedDay && selectedDay !== todayKey && (
                <Button variant="ghost" size="sm" className="text-xs h-8 gap-1" onClick={() => setSelectedDay(null)}>
                  <RotateCcw className="w-3 h-3" /> Auj.
                </Button>
              )}
            </div>
          </div>

          {/* Day summary card */}
          <Card className="overflow-hidden border-border">
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                {dayAgg.total > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {dayAgg.done}/{dayAgg.total} action{dayAgg.total !== 1 ? "s" : ""} terminée{dayAgg.done !== 1 ? "s" : ""}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground/60 italic">Aucune tâche planifiée</p>
                )}
              </div>
              {featureFlags.feature_progression && dayAgg.total > 0 ? (
                <Badge variant={dayAgg.revenue > 0 ? "default" : "secondary"} className="text-sm font-bold shrink-0">
                  +{dayAgg.revenue}€
                </Badge>
              ) : !featureFlags.feature_progression ? null : (
                <span className="text-sm text-muted-foreground/40 shrink-0">—</span>
              )}
            </div>
          </Card>
        </motion.div>

        {/* ─── Two-column layout (desktop) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: chart + actions */}
          <div className="lg:col-span-7 space-y-5">
            {featureFlags.feature_progression && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />
              </motion.div>
            )}

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className="overflow-hidden border-border">
                <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-primary" />
                    <h3 className="font-semibold text-foreground text-sm capitalize">
                      {formatDayFull(displayDay)}
                    </h3>
                  </div>
                  {selectedDay && selectedDay !== todayKey && (
                    <Button variant="ghost" size="sm" className="text-xs h-7 gap-1" onClick={() => setSelectedDay(null)}>
                      <RotateCcw className="w-3 h-3" /> Aujourd'hui
                    </Button>
                  )}
                </div>

                <div className="p-4">
                  {loading ? (
                    <div className="space-y-3">
                      <div className="h-5 w-40 rounded bg-secondary animate-pulse" />
                      <div className="h-4 w-full rounded bg-secondary animate-pulse" />
                      <div className="h-4 w-2/3 rounded bg-secondary animate-pulse" />
                    </div>
                  ) : displayActions.length === 0 ? (
                    <div className="py-8 text-center">
                      <CalendarIcon className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">Aucune action ce jour.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {displayActions.map((a, idx) => (
                        <ActionCard key={a.id} action={a} index={idx} onClick={() => setSelectedAction(a)} />
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          </div>

          {/* Right: Desktop day-by-day history */}
          <motion.div
            className="hidden lg:block lg:col-span-5"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <RecentHistoryPanel
              actions={actions}
              days={14}
              onDayClick={(day) => setSelectedDay(day)}
              selectedDay={displayDay}
              hideRevenue={!featureFlags.feature_progression}
            />
          </motion.div>
        </div>
      </main>
    {selectedAction && (
        <ActionDetail
          action={selectedAction}
          open={!!selectedAction}
          onBack={() => setSelectedAction(null)}
          onStatusChange={async (status, reason) => {
            await updateActionStatus(selectedAction.id, status, reason);
            setSelectedAction(null);
          }}
          canDelegate={false}
          isManager={false}
          readOnly={selectedAction.day?.slice(0, 10) !== todayKey}
        />
      )}
    </div>
  );
}

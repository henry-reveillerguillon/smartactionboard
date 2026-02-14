import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import { useActions } from "@/hooks/useActions";
import { useMemo, useState, useEffect } from "react";
import ActionCard from "@/components/ActionCard";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";

export default function Stats() {
  const { role, loading: roleLoading } = useUserRole();
  const { flags: featureFlags, loading: flagsLoading } = useFeatureFlags();
  const navigate = useNavigate();
  const { actions, loading } = useActions();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  

  useEffect(() => {
    if (roleLoading || flagsLoading) return;
    if (role === "siege") navigate("/siege-stats", { replace: true });
    else if (!featureFlags.feature_history) navigate("/", { replace: true });
  }, [roleLoading, flagsLoading, role, navigate, featureFlags.feature_history]);

  const todayKey = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  const doneByDay = useMemo(() => {
    const map = new Map<string, { revenue: number; done: number; total: number }>();
    for (const a of actions) {
      const day = (a.day ?? "").slice(0, 10);
      if (!day) continue;
      const row = map.get(day) ?? { revenue: 0, done: 0, total: 0 };
      row.total += 1;
      if (a.status === "done") {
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

  const daysDesc = useMemo(() => [...performance.days].reverse(), [performance.days]);

  const displayDay = selectedDay ?? todayKey;
  const displayActions = useMemo(
    () => actions.filter((a) => (a.day ?? "").slice(0, 10) === displayDay),
    [actions, displayDay],
  );

  const formatDayShort = (day: string) => {
    if (day === todayKey) return "Auj.";
    const d = new Date(day);
    return format(d, "EEE d", { locale: fr });
  };

  const formatDayFull = (day: string) => {
    if (day === todayKey) return "Aujourd'hui";
    const d = new Date(day);
    return format(d, "EEEE d MMMM", { locale: fr });
  };


  const dayAgg = doneByDay.get(displayDay) ?? { revenue: 0, done: 0, total: 0 };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        eyebrow="Statistiques"
        title="Historique"
        subtitle="Jour par jour"
        left={<SidebarTrigger className="mt-0.5" />}
      />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-5 pb-8 space-y-5">
        {/* ─── Mobile day picker ─── */}
        <div className="lg:hidden space-y-3">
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
              {/* Prev / Next day buttons */}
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
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-8 gap-1"
                  onClick={() => setSelectedDay(null)}
                >
                  <RotateCcw className="w-3 h-3" />
                  Auj.
                </Button>
              )}
            </div>
          </div>

          {/* Day summary */}
          <Card className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {dayAgg.done}/{dayAgg.total} action{dayAgg.total !== 1 ? "s" : ""} terminée{dayAgg.done !== 1 ? "s" : ""}
              </p>
            </div>
            <Badge
              variant={dayAgg.revenue > 0 ? "default" : "secondary"}
              className="text-sm font-bold shrink-0"
            >
              +{dayAgg.revenue}€
            </Badge>
          </Card>
        </div>

        {/* ─── Two-column layout (desktop) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: chart + actions */}
          <div className="lg:col-span-7 space-y-5">
            {featureFlags.feature_progression && (
              <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />
            )}

            <section className="space-y-3">
              {/* Desktop day title */}
              <div className="hidden lg:flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground capitalize">
                  {formatDayFull(displayDay)}
                </h2>
                {selectedDay && selectedDay !== todayKey && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7 gap-1"
                    onClick={() => setSelectedDay(null)}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Aujourd'hui
                  </Button>
                )}
              </div>

              {/* Mobile title */}
              <h2 className="lg:hidden text-sm font-semibold text-foreground">
                Actions du jour
              </h2>

              {loading ? (
                <Card className="rounded-2xl p-5 border border-border bg-card">
                  <div className="h-5 w-40 rounded bg-secondary animate-pulse" />
                  <div className="mt-3 h-4 w-full rounded bg-secondary animate-pulse" />
                  <div className="mt-2 h-4 w-2/3 rounded bg-secondary animate-pulse" />
                </Card>
              ) : displayActions.length === 0 ? (
                <Card className="rounded-2xl border border-border bg-card p-6 text-center">
                  <Calendar className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Aucune action ce jour.
                  </p>
                </Card>
              ) : (
                <div className="space-y-3">
                  {displayActions.map((a, idx) => (
                    <ActionCard key={a.id} action={a} index={idx} onClick={() => {}} />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right: Desktop day-by-day history (hidden on mobile) */}
          <div className="hidden lg:block lg:col-span-5">
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">Historique par jour</h2>
              <div className="space-y-2 lg:max-h-[calc(100vh-200px)] lg:overflow-y-auto lg:pr-2">
                {daysDesc.map((day) => {
                  const agg = doneByDay.get(day) ?? { revenue: 0, done: 0, total: 0 };
                  const isToday = day === todayKey;
                  const isSelected = day === displayDay;
                  return (
                    <Card
                      key={day}
                      onClick={() => setSelectedDay(day)}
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
                          <p className="text-xs text-muted-foreground">
                            {agg.done}/{agg.total} action{agg.total !== 1 ? "s" : ""} terminée{agg.done !== 1 ? "s" : ""}
                          </p>
                        </div>
                        <Badge
                          variant={agg.revenue > 0 ? "default" : "outline"}
                          className="text-xs font-bold shrink-0"
                        >
                          +{agg.revenue}€
                        </Badge>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

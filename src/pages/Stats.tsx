import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import { useActions } from "@/hooks/useActions";
import { useMemo, useState, useEffect, useRef } from "react";
import ActionCard from "@/components/ActionCard";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Calendar, RotateCcw } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { useNavigate } from "react-router-dom";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";

export default function Stats() {
  const { role, loading: roleLoading } = useUserRole();
  const navigate = useNavigate();
  const { actions, loading } = useActions();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!roleLoading && role === "siege") navigate("/siege-stats", { replace: true });
  }, [roleLoading, role, navigate]);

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

  // Scroll to "today" pill on mount
  useEffect(() => {
    if (scrollRef.current) {
      const todayEl = scrollRef.current.querySelector('[data-today="true"]');
      if (todayEl) {
        todayEl.scrollIntoView({ inline: "center", block: "nearest" });
      }
    }
  }, [performance.days]);

  const dayAgg = doneByDay.get(displayDay) ?? { revenue: 0, done: 0, total: 0 };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader
        title="Historique"
        subtitle="Jour par jour"
        left={<SidebarTrigger className="mt-0.5" />}
      />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 pb-8 space-y-5">
        {/* ─── Mobile day picker (horizontal scroll) ─── */}
        <div className="lg:hidden space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-primary" />
              Sélectionner un jour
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

          <div
            ref={scrollRef}
            className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-none snap-x snap-mandatory"
          >
            {daysDesc.map((day) => {
              const agg = doneByDay.get(day) ?? { revenue: 0, done: 0, total: 0 };
              const isSelected = day === displayDay;
              const isToday = day === todayKey;
              const allDone = agg.total > 0 && agg.done === agg.total;

              return (
                <button
                  key={day}
                  data-today={isToday ? "true" : undefined}
                  onClick={() => setSelectedDay(day)}
                  className={`
                    snap-center shrink-0 flex flex-col items-center gap-0.5 rounded-xl px-3 py-2 min-w-[70px]
                    border transition-all text-center
                    ${isSelected
                      ? "border-primary bg-primary/10 ring-1 ring-primary/20"
                      : "border-border bg-card hover:border-primary/30"
                    }
                  `}
                >
                  <span className={`text-xs font-medium capitalize ${isSelected ? "text-primary" : "text-foreground"}`}>
                    {formatDayShort(day)}
                  </span>
                  <span className={`text-[10px] ${agg.revenue > 0 ? "text-success font-semibold" : "text-muted-foreground"}`}>
                    {agg.revenue > 0 ? `+${agg.revenue}€` : "—"}
                  </span>
                  {allDone && (
                    <CheckCircle2 className="w-3 h-3 text-success" />
                  )}
                  {!allDone && agg.total > 0 && (
                    <span className="text-[9px] text-muted-foreground">{agg.done}/{agg.total}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ─── Day summary card (mobile) ─── */}
        <div className="lg:hidden">
          <Card className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground capitalize">
                {formatDayFull(displayDay)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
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
            <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />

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

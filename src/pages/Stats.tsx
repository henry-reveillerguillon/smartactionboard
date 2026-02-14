import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import { useActions } from "@/hooks/useActions";
import { useMemo, useState, useEffect } from "react";
import ActionCard from "@/components/ActionCard";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ChevronRight } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { useNavigate } from "react-router-dom";

export default function Stats() {
  const { role, loading: roleLoading } = useUserRole();
  const navigate = useNavigate();
  const { actions, loading } = useActions();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  // Redirect siege to dedicated stats page
  useEffect(() => {
    if (!roleLoading && role === "siege") navigate("/siege-stats", { replace: true });
  }, [roleLoading, role, navigate]);

  const todayKey = useMemo(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  const doneByDay = useMemo(() => {
    const map = new Map<string, { revenue: number; done: number; total: number }>();
    for (const a of actions) {
      const day = (a.day ?? '').slice(0, 10);
      if (!day) continue;
      const row = map.get(day) ?? { revenue: 0, done: 0, total: 0 };
      row.total += 1;
      if (a.status === 'done') {
        row.done += 1;
        row.revenue += typeof a.revenue_impact === 'number' ? a.revenue_impact : 0;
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
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const da = String(d.getDate()).padStart(2, '0');
      days.push(`${y}-${m}-${da}`);
    }

    const series = days.map((key) => ({
      label: key.slice(5),
      value: doneByDay.get(key)?.revenue ?? 0,
    }));

    return { todayGain, series, days };
  }, [doneByDay, todayKey]);

  const daysDesc = useMemo(() => [...performance.days].reverse(), [performance.days]);

  // Actions for the selected day (or today if none selected)
  const displayDay = selectedDay ?? todayKey;
  const displayActions = useMemo(
    () => actions.filter((a) => (a.day ?? '').slice(0, 10) === displayDay),
    [actions, displayDay],
  );

  const formatDayLabel = (day: string) => {
    if (day === todayKey) return "Aujourd'hui";
    const date = new Date(day);
    return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader title="Historique" subtitle="Jour par jour" left={<SidebarTrigger className="mt-0.5" />} />
      <main className="mx-auto w-full max-w-6xl px-4 py-6">
        <header className="mb-6">
          <h1 className="text-xl font-semibold">Historique</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Suivi des gains et des actions terminées (agrégé par jour).
          </p>
        </header>

        {/* Two-column layout on large screens */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left column: Performance widget + Selected day's actions */}
          <div className="lg:col-span-7 space-y-6">
            <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground capitalize">
                  {formatDayLabel(displayDay)}
                </h2>
                {selectedDay && selectedDay !== todayKey && (
                  <button
                    onClick={() => setSelectedDay(null)}
                    className="text-xs text-primary hover:underline"
                  >
                    Voir aujourd'hui
                  </button>
                )}
              </div>
              {loading ? (
                <Card className="rounded-2xl p-5 border border-border bg-card">
                  <div className="h-5 w-40 rounded bg-secondary animate-pulse" />
                  <div className="mt-3 h-4 w-full rounded bg-secondary animate-pulse" />
                  <div className="mt-2 h-4 w-2/3 rounded bg-secondary animate-pulse" />
                </Card>
              ) : displayActions.length === 0 ? (
                <Card className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
                  Aucune action ce jour.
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

          {/* Right column: Day-by-day history */}
          <div className="lg:col-span-5">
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
                          ? 'border-primary ring-1 ring-primary/20 bg-primary/5' 
                          : isToday 
                            ? 'border-primary/30 bg-primary/5' 
                            : 'border-border'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">
                            {isToday ? "Aujourd'hui" : day}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {agg.done}/{agg.total} action{agg.total !== 1 ? 's' : ''} terminée{agg.done !== 1 ? 's' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className={`text-base font-bold ${agg.revenue > 0 ? 'text-success' : 'text-muted-foreground'}`}>
                            +{agg.revenue}€
                          </p>
                          <ChevronRight className={`w-4 h-4 transition-colors ${isSelected ? 'text-primary' : 'text-muted-foreground/50'}`} />
                        </div>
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
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { PerformanceWidget } from "@/components/PerformanceWidget";
import { useActions } from "@/hooks/useActions";
import { useMemo } from "react";
import ActionCard from "@/components/ActionCard";
import { SidebarTrigger } from "@/components/ui/sidebar";

export default function Stats() {
  const { actions, loading } = useActions();

  const doneByDay = useMemo(() => {
    const map = new Map<string, { revenue: number; done: number }>();
    for (const a of actions) {
      const day = (a.day ?? '').slice(0, 10);
      if (!day) continue;
      const row = map.get(day) ?? { revenue: 0, done: 0 };
      if (a.status === 'done') {
        row.done += 1;
        row.revenue += typeof a.revenue_impact === 'number' ? a.revenue_impact : 0;
      }
      map.set(day, row);
    }
    return map;
  }, [actions]);

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const performance = useMemo(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayKeyLocal = `${yyyy}-${mm}-${dd}`;

    const todayGain = doneByDay.get(todayKeyLocal)?.revenue ?? 0;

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
  }, [doneByDay]);

  const daysDesc = useMemo(() => [...performance.days].reverse(), [performance.days]);

  const todaysActions = useMemo(
    () => actions.filter((a) => (a.day ?? '').slice(0, 10) === todayKey),
    [actions, todayKey],
  );

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader title="Historique" subtitle="Jour par jour" left={<SidebarTrigger className="mt-0.5" />} />
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <header className="mb-4">
          <h1 className="text-xl font-semibold">Historique</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Suivi des gains et des actions terminées (agrégé par jour).
          </p>
        </header>

        <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />

        <section className="mt-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Aujourd’hui</h2>
          {loading ? (
            <Card className="rounded-2xl p-5 border border-border bg-card">
              <div className="h-5 w-40 rounded bg-secondary animate-pulse" />
              <div className="mt-3 h-4 w-full rounded bg-secondary animate-pulse" />
              <div className="mt-2 h-4 w-2/3 rounded bg-secondary animate-pulse" />
            </Card>
          ) : todaysActions.length === 0 ? (
            <Card className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
              Aucune action aujourd’hui.
            </Card>
          ) : (
            <div className="space-y-3">
              {todaysActions.map((a, idx) => (
                <ActionCard key={a.id} action={a} index={idx} onClick={() => {}} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Derniers jours</h2>
          {daysDesc.map((day) => {
            const agg = doneByDay.get(day) ?? { revenue: 0, done: 0 };
            return (
              <Card key={day} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{day}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Actions terminées : {agg.done}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Gain</p>
                    <p className="text-lg font-bold text-foreground">+{agg.revenue}€</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
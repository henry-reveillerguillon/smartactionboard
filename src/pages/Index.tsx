import { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { UserRound, CheckCircle2, ChevronRight } from 'lucide-react';
import { type CityWeather, WeatherCitySelect, type WeatherKind } from '@/components/WeatherCitySelect';

type DailyActionType = 'stock' | 'clienteling' | 'performance';

type DailyAction = {
  id: string;
  type: DailyActionType;
  title: string;
  message: string;
  data: string;
  done: boolean;
};

const dailyActionsSeed: DailyAction[] = [
  {
    id: 'stock-weather',
    type: 'stock',
    title: 'Météo Advantage',
    message: "Il pleut cet après-midi 🌧️. Sors les 5 imperméables jaunes (Réf X) en tête de gondole.",
    data: 'Stock : 5 unités',
    done: false,
  },
  {
    id: 'clienteling-pickup',
    type: 'clienteling',
    title: 'Retrait Commande',
    message: 'Mme Dupont vient à 10h. Propose-lui l’écharpe assortie à sa commande.',
    data: 'Panier potentiel : +45€',
    done: false,
  },
  {
    id: 'performance-men',
    type: 'performance',
    title: 'Boost Rayon Homme',
    message: "Le rayon Homme a sous-performé hier (-10%). Challenge l'équipe sur ce rayon.",
    data: 'Objectif : +200€',
    done: false,
  },
];

const cityWeatherOptions: CityWeather[] = [
  { id: 'nantes_rain', city: 'Nantes', tempC: 12, kind: 'rain' },
  { id: 'marseille_sun', city: 'Marseille', tempC: 24, kind: 'sun' },
  { id: 'lille_cloud', city: 'Lille', tempC: 9, kind: 'cloud' },
  { id: 'lyon_snow', city: 'Lyon', tempC: 2, kind: 'snow' },
];

function briefSubtitle(kind: WeatherKind) {
  if (kind === 'rain') return 'Pluie prévue : parfait pour activer les essentiels météo.';
  if (kind === 'sun') return 'Grand soleil : mise en avant des pièces légères et accessoires.';
  if (kind === 'snow') return 'Froid marqué : pousse les couches chaudes et les essentiels hiver.';
  return 'Ciel couvert : optimise les zones clés et garde le rythme.';
}

function stockWeatherActionFor(kind: WeatherKind): Pick<DailyAction, 'title' | 'message' | 'data'> {
  if (kind === 'rain') {
    return {
      title: 'Météo Advantage',
      message: "Il pleut cet après-midi 🌧️. Sors les 5 imperméables jaunes (Réf X) en tête de gondole.",
      data: 'Stock : 5 unités',
    };
  }
  if (kind === 'sun') {
    return {
      title: 'Soleil Booster',
      message: "Grand soleil aujourd’hui ☀️. Mets en avant les lunettes & chapeaux près de l’entrée (Réf S-12).",
      data: 'Uplift estimé : +35€',
    };
  }
  if (kind === 'snow') {
    return {
      title: 'Froid Express',
      message: "Températures basses ❄️. Place les gants & bonnets en caisse pour du panier d’impulsion.",
      data: 'Stock : 18 accessoires',
    };
  }
  return {
    title: 'Nuages Opportunity',
    message: "Ciel couvert ☁️. Mets les sweats légers en avant et vérifie la disponibilité des best-sellers.",
    data: 'Focus : top 3 ventes',
  };
}

function tokenColor(token: '--success' | '--primary' | '--destructive' | '--info') {
  if (typeof window === 'undefined') return '#000000';
  const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return `hsl(${v})`;
}

function actionAccentClass(type: DailyActionType) {
  // Respect design tokens (no hard-coded colors)
  if (type === 'stock') return 'bg-destructive/10 text-destructive';
  if (type === 'clienteling') return 'bg-info/10 text-info';
  return 'bg-primary/10 text-primary';
}

function actionPillClass(type: DailyActionType) {
  if (type === 'stock') return 'bg-destructive/10 text-destructive';
  if (type === 'clienteling') return 'bg-info/10 text-info';
  return 'bg-primary/10 text-primary';
}

function actionLabel(type: DailyActionType) {
  if (type === 'stock') return 'Stock / Météo';
  if (type === 'clienteling') return 'Clienteling';
  return 'Performance';
}

const Index = () => {
  const [cityWeatherId, setCityWeatherId] = useState<string>(cityWeatherOptions[0].id);
  const selectedCity = useMemo(
    () => cityWeatherOptions.find((c) => c.id === cityWeatherId) ?? cityWeatherOptions[0],
    [cityWeatherId],
  );

  const [actions, setActions] = useState<DailyAction[]>(dailyActionsSeed);
  const [activeId, setActiveId] = useState<string | null>(null);

  const actionsWithWeather = useMemo(() => {
    const weatherPatch = stockWeatherActionFor(selectedCity.kind);
    return actions.map((a) => (a.id === 'stock-weather' ? { ...a, ...weatherPatch } : a));
  }, [actions, selectedCity.kind]);

  const completedCount = useMemo(
    () => actionsWithWeather.filter((a) => a.done).length,
    [actionsWithWeather],
  );
  const total = actionsWithWeather.length;
  const progressPct = Math.round((completedCount / total) * 100);

  const activeAction = useMemo(
    () => actionsWithWeather.find((a) => a.id === activeId) ?? null,
    [actionsWithWeather, activeId],
  );

  const triggerConfetti = useCallback(() => {
    const defaults = { origin: { y: 0.72 }, zIndex: 1000 };
    const colors = [tokenColor('--success'), tokenColor('--info'), tokenColor('--primary')];

    confetti({
      ...defaults,
      particleCount: 55,
      spread: 70,
      startVelocity: 28,
      decay: 0.92,
      scalar: 0.9,
      colors,
    });
  }, []);

  const markDone = useCallback(
    (id: string) => {
      setActions((prev) => prev.map((a) => (a.id === id ? { ...a, done: true } : a)));
      triggerConfetti();
    },
    [triggerConfetti],
  );

  return (
    <div className="app-container">
      {/* Header */}
      <header className="safe-top px-5 pb-4 bg-card border-b border-border">
        <div className="mx-auto w-full max-w-5xl flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground">NovaPulse</p>
            <h1 className="text-xl font-bold text-foreground truncate">Smart Action Board</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <WeatherCitySelect value={cityWeatherId} onChange={setCityWeatherId} options={cityWeatherOptions} />

            <button
              type="button"
              aria-label="Profil (Julie)"
              className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-sm"
            >
              <UserRound className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="px-5 py-6">
        <div className="mx-auto w-full max-w-5xl space-y-5">
          <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
            {/* Gamification */}
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3 lg:col-span-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-foreground">Bonjour Julie 👋</p>
                  <p className="text-sm text-muted-foreground">
                    Voici tes 3 priorités pour booster ton mardi. {briefSubtitle(selectedCity.kind)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-foreground">{completedCount}/3</p>
                  <p className="text-xs text-muted-foreground">réalisées</p>
                </div>
              </div>

              <Card className="rounded-2xl p-5 border border-border bg-card">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Progression</p>
                    <p className="text-xs text-muted-foreground">Objectif : terminer avant midi</p>
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                    <span className="text-lg font-bold text-primary">{progressPct}%</span>
                  </div>
                </div>
                <div className="mt-4 progress-container">
                  <motion.div
                    className="progress-bar"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  />
                </div>
              </Card>
            </motion.section>

            {/* Daily 3 */}
            <section className="space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">The Daily 3</h2>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActions(dailyActionsSeed);
                    setActiveId(null);
                  }}
                >
                  Réinitialiser (démo)
                </Button>
              </div>

              <div className="space-y-3">
                {actionsWithWeather.map((action, idx) => (
                  <motion.div
                    key={action.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <Card
                      className={
                        "rounded-2xl border border-border bg-card overflow-hidden " +
                        (action.done ? 'opacity-60' : 'opacity-100')
                      }
                    >
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={
                                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 " +
                                actionAccentClass(action.type)
                              }
                            >
                              <CheckCircle2 className={"w-5 h-5 " + (action.done ? 'animate-check-bounce' : '')} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={
                                    "text-xs font-semibold px-2.5 py-0.5 rounded-full " +
                                    actionPillClass(action.type)
                                  }
                                >
                                  {actionLabel(action.type)}
                                </span>
                                {action.done && <span className="text-xs font-medium text-success">Fait</span>}
                              </div>
                              <p className="mt-2 text-base font-semibold text-foreground truncate">{action.title}</p>
                              <p className="mt-1 text-sm text-muted-foreground">{action.message}</p>
                              <div className="mt-3 rounded-xl bg-secondary px-3 py-2">
                                <p className="text-sm font-semibold text-foreground">{action.data}</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            className="btn-thumb"
                            disabled={action.done}
                            onClick={() => markDone(action.id)}
                          >
                            Fait ✅
                          </Button>

                          <Button
                            type="button"
                            variant="secondary"
                            className="btn-thumb"
                            onClick={() => setActiveId(action.id)}
                          >
                            Détails
                            <ChevronRight className="w-4 h-4 ml-2" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </section>
          </div>

          {/* Bravo */}
          <AnimatePresence>
            {completedCount === 3 && (
              <motion.section
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="text-center py-8"
              >
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-success/10 flex items-center justify-center">
                  <span className="text-3xl">🚀</span>
                </div>
                <h3 className="text-xl font-semibold text-foreground">Bravo Julie !</h3>
                <p className="text-muted-foreground mt-1">Journée sécurisée.</p>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Drawer Détails */}
      <Sheet open={Boolean(activeId)} onOpenChange={(open) => !open && setActiveId(null)}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          {activeAction && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle>{activeAction.title}</SheetTitle>
                <SheetDescription>{actionLabel(activeAction.type)}</SheetDescription>
              </SheetHeader>

              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-sm text-muted-foreground">Pourquoi ?</p>
                <p className="mt-1 text-sm font-medium text-foreground">{activeAction.message}</p>
                <div className="mt-3 rounded-xl bg-secondary px-3 py-2">
                  <p className="text-sm font-semibold text-foreground">{activeAction.data}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  className="btn-thumb"
                  disabled={activeAction.done}
                  onClick={() => {
                    markDone(activeAction.id);
                    setActiveId(null);
                  }}
                >
                  Fait ✅
                </Button>
                <Button type="button" variant="secondary" className="btn-thumb" onClick={() => setActiveId(null)}>
                  Fermer
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Index;

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { UserRound, CheckCircle2, ChevronRight, Clock } from 'lucide-react';
import { type WeatherKind } from '@/components/WeatherCitySelect';
import { WeatherPill } from '@/components/WeatherPill';
import {
  STORE_NAME_STORAGE_KEY,
  getStoredBriefTime,
  getStoredCityWeatherId,
  getStoredFirstName,
  getStoredStorePresetId,
  getStoredString,
  setStoredCityWeatherId,
  setStoredStorePresetId,
  setStoredString,
} from '@/lib/weatherPrefs';
import { useNavigate } from 'react-router-dom';
import { cityWeatherOptions } from '@/lib/weatherCities';
import type { UserRole } from '@/lib/briefTone';
import { briefLine } from '@/lib/briefTone';
import { toast } from '@/hooks/use-toast';
import { AppHeader } from '@/components/AppHeader';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { useStores } from '@/hooks/useStores';
import { useActions } from '@/hooks/useActions';
import { PerformanceWidget } from '@/components/PerformanceWidget';

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

function weatherCacheKey(cityId: string) {
  return `np_weather_cache_${cityId}`;
}

function formatHHMM(date: Date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function isAfterBriefTime(briefTime: string, now = new Date()) {
  const match = /^\d{2}:\d{2}$/.test(briefTime);
  if (!match) return false;
  const [hh, mm] = briefTime.split(':').map((n) => Number(n));
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const minutesBrief = hh * 60 + mm;
  return minutesNow > minutesBrief;
}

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

function weatherKindFromCode(code: number): WeatherKind {
  // Open-Meteo weather codes: https://open-meteo.com/en/docs
  if (code === 0) return 'sun';
  if (code === 1 || code === 2 || code === 3 || code === 45 || code === 48) return 'cloud';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return 'rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  return 'cloud';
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
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, getStore } = useStores();
  const { completedActions: dbCompleted } = useActions();

  const [cityWeatherId, setCityWeatherId] = useState<string>(() => getStoredCityWeatherId(cityWeatherOptions[0].id));
  const [firstName, setFirstName] = useState(() => getStoredFirstName('Julie'));
  const [briefTime, setBriefTime] = useState(() => getStoredBriefTime('08:30'));
  const [activeStoreId, setActiveStoreId] = useState(() => getStoredStorePresetId('paris_opera'));
  const [activeStoreLabel, setActiveStoreLabel] = useState(() => getStoredString(STORE_NAME_STORAGE_KEY, 'Paris-Opéra'));
  const [nowTick, setNowTick] = useState(() => Date.now());
  const selectedCity = useMemo(
    () => cityWeatherOptions.find((c) => c.id === cityWeatherId) ?? cityWeatherOptions[0],
    [cityWeatherId],
  );

  const [liveWeather, setLiveWeather] = useState<{ tempC: number; kind: WeatherKind } | null>(null);
  const [refreshingWeather, setRefreshingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherUpdatedAt, setWeatherUpdatedAt] = useState<Date | null>(null);

  const [weatherDetailsOpen, setWeatherDetailsOpen] = useState(false);
  const [weatherDetailsLoading, setWeatherDetailsLoading] = useState(false);
  const [weatherDetailsError, setWeatherDetailsError] = useState<string | null>(null);
  const [weatherDetails, setWeatherDetails] = useState<null | {
    apparentC: number;
    nextHours: Array<{ time: Date; tempC: number; apparentC: number }>;
  }>(null);

  const headerWeatherLabel = useMemo(
    () => ({
      city: selectedCity.city,
      tempC: liveWeather?.tempC ?? selectedCity.tempC,
      kind: liveWeather?.kind ?? selectedCity.kind,
    }),
    [selectedCity.city, selectedCity.kind, selectedCity.tempC, liveWeather],
  );

  const [actions, setActions] = useState<DailyAction[]>(dailyActionsSeed);
  const [activeId, setActiveId] = useState<string | null>(null);

  const actionsWithWeather = useMemo(() => {
    const weatherPatch = stockWeatherActionFor(headerWeatherLabel.kind);
    return actions.map((a) => (a.id === 'stock-weather' ? { ...a, ...weatherPatch } : a));
  }, [actions, headerWeatherLabel.kind]);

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

  const refreshWeather = useCallback(async () => {
    setRefreshingWeather(true);
    setWeatherError(null);
    try {
      // 1) Use cache if still fresh (10 min)
      const cacheRaw = typeof window !== 'undefined' ? window.localStorage.getItem(weatherCacheKey(selectedCity.id)) : null;
      if (cacheRaw) {
        const parsed = JSON.parse(cacheRaw) as {
          tempC?: number;
          kind?: WeatherKind;
          fetchedAt?: string;
        };
        const fetchedAtMs = parsed.fetchedAt ? Date.parse(parsed.fetchedAt) : NaN;
        const fresh = Number.isFinite(fetchedAtMs) && Date.now() - fetchedAtMs < WEATHER_CACHE_TTL_MS;
        if (fresh && typeof parsed.tempC === 'number' && typeof parsed.kind === 'string') {
          setLiveWeather({ tempC: parsed.tempC, kind: parsed.kind });
          setWeatherUpdatedAt(new Date(fetchedAtMs));
          return;
        }
      }

      // 2) Fetch live
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(selectedCity.latitude));
      url.searchParams.set('longitude', String(selectedCity.longitude));
      url.searchParams.set('current', 'temperature_2m,weather_code');
      url.searchParams.set('timezone', 'auto');

      const res = await fetch(url.toString());
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        current?: { temperature_2m?: number; weather_code?: number };
      };

      const temp = json.current?.temperature_2m;
      const code = json.current?.weather_code;
      if (typeof temp !== 'number' || typeof code !== 'number') throw new Error('Réponse météo invalide');

      const next = { tempC: Math.round(temp), kind: weatherKindFromCode(code) };
      const fetchedAt = new Date();
      setLiveWeather(next);
      setWeatherUpdatedAt(fetchedAt);

      // 3) Save cache
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(
          weatherCacheKey(selectedCity.id),
          JSON.stringify({ ...next, fetchedAt: fetchedAt.toISOString() }),
        );
      }
    } catch (e) {
      setWeatherError(e instanceof Error ? e.message : 'Erreur météo');
      setLiveWeather(null); // fallback to mock
      setWeatherUpdatedAt(null);
    } finally {
      setRefreshingWeather(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude]);

  const openWeatherDetails = useCallback(async () => {
    setWeatherDetailsOpen(true);
    setWeatherDetailsError(null);
    setWeatherDetailsLoading(true);
    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(selectedCity.latitude));
      url.searchParams.set('longitude', String(selectedCity.longitude));
      url.searchParams.set('current', 'temperature_2m,apparent_temperature,weather_code');
      url.searchParams.set('hourly', 'temperature_2m,apparent_temperature');
      url.searchParams.set('forecast_hours', '4');
      url.searchParams.set('timezone', 'auto');

      const res = await fetch(url.toString());
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = (await res.json()) as {
        current?: { apparent_temperature?: number };
        hourly?: { time?: string[]; temperature_2m?: number[]; apparent_temperature?: number[] };
      };

      const apparent = json.current?.apparent_temperature;
      if (typeof apparent !== 'number') throw new Error('Réponse météo invalide (ressenti)');

      const times = json.hourly?.time ?? [];
      const temps = json.hourly?.temperature_2m ?? [];
      const appTemps = json.hourly?.apparent_temperature ?? [];
      const nextHours: Array<{ time: Date; tempC: number; apparentC: number }> = [];
      for (let i = 0; i < Math.min(3, times.length, temps.length, appTemps.length); i++) {
        const t = new Date(times[i]);
        nextHours.push({ time: t, tempC: Math.round(temps[i]), apparentC: Math.round(appTemps[i]) });
      }

      setWeatherDetails({ apparentC: Math.round(apparent), nextHours });
    } catch (e) {
      setWeatherDetails(null);
      setWeatherDetailsError(e instanceof Error ? e.message : 'Erreur météo');
    } finally {
      setWeatherDetailsLoading(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude]);

  // Magasin par défaut (pas de sélection côté UI)
  useEffect(() => {
    if (stores.length === 0) return;
    const stored = getStore(activeStoreId);
    const fallback = stores[0];
    const store = stored ?? fallback;
    if (!store) return;

    if (!stored && store.id !== activeStoreId) {
      setActiveStoreId(store.id);
      setStoredStorePresetId(store.id);
    }

    setActiveStoreLabel(store.label);
    setStoredString(STORE_NAME_STORAGE_KEY, store.label);

    setCityWeatherId(store.city_id);
    setStoredCityWeatherId(store.city_id);
  }, [activeStoreId, getStore, stores]);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
  }, [authLoading, navigate, user]);

  // (multi-magasins supprimé) : plus de verrouillage par store_memberships

  // Reset live weather when switching cities; user refreshes manually (per UX choice)
  useEffect(() => {
    setLiveWeather(null);
    setWeatherError(null);
    setWeatherUpdatedAt(null);

    // Load cache immediately for this city (no network)
    try {
      const cacheRaw = typeof window !== 'undefined' ? window.localStorage.getItem(weatherCacheKey(cityWeatherId)) : null;
      if (!cacheRaw) return;
      const parsed = JSON.parse(cacheRaw) as { tempC?: number; kind?: WeatherKind; fetchedAt?: string };
      const fetchedAtMs = parsed.fetchedAt ? Date.parse(parsed.fetchedAt) : NaN;
      const fresh = Number.isFinite(fetchedAtMs) && Date.now() - fetchedAtMs < WEATHER_CACHE_TTL_MS;
      if (fresh && typeof parsed.tempC === 'number' && typeof parsed.kind === 'string') {
        setLiveWeather({ tempC: parsed.tempC, kind: parsed.kind });
        setWeatherUpdatedAt(new Date(fetchedAtMs));
      } else if (cacheRaw) {
        toast({
          title: 'Météo à actualiser',
          description: 'Les données météo sont expirées. Appuie sur “Actualiser”.',
        });
      }
    } catch {
      // ignore cache parsing issues
    }
  }, [cityWeatherId]);

  // React to city changes made from /profile
  useEffect(() => {
    const onCityChanged = (e: Event) => {
      const evt = e as CustomEvent<{ id: string }>;
      if (evt?.detail?.id) setCityWeatherId(evt.detail.id);
    };
    window.addEventListener('np:city-weather-changed', onCityChanged as EventListener);
    return () => window.removeEventListener('np:city-weather-changed', onCityChanged as EventListener);
  }, []);

  // (multi-magasins supprimé) : plus d'événements de changement de magasin

  // role is loaded from backend (useUserRole)

  // React to name/time changes made from /profile
  useEffect(() => {
    const onFirstNameChanged = (e: Event) => {
      const evt = e as CustomEvent<{ firstName: string }>;
      if (evt?.detail?.firstName) setFirstName(evt.detail.firstName);
    };
    const onBriefTimeChanged = (e: Event) => {
      const evt = e as CustomEvent<{ briefTime: string }>;
      if (evt?.detail?.briefTime) setBriefTime(evt.detail.briefTime);
    };
    window.addEventListener('np:first-name-changed', onFirstNameChanged as EventListener);
    window.addEventListener('np:brief-time-changed', onBriefTimeChanged as EventListener);
    return () => {
      window.removeEventListener('np:first-name-changed', onFirstNameChanged as EventListener);
      window.removeEventListener('np:brief-time-changed', onBriefTimeChanged as EventListener);
    };
  }, []);

  // minute tick to update "en retard" state
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const isLate = useMemo(() => isAfterBriefTime(briefTime, new Date(nowTick)), [briefTime, nowTick]);

  const performance = useMemo(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayKey = `${yyyy}-${mm}-${dd}`;

    const doneByDay = new Map<string, number>();
    for (const a of dbCompleted) {
      const day = (a.day ?? '').slice(0, 10);
      if (!day) continue;
      const v = typeof a.revenue_impact === 'number' ? a.revenue_impact : 0;
      doneByDay.set(day, (doneByDay.get(day) ?? 0) + v);
    }

    const todayGain = doneByDay.get(todayKey) ?? 0;

    // last 7 days including today
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const da = String(d.getDate()).padStart(2, '0');
      days.push(`${y}-${m}-${da}`);
    }

    const series = days.map((key) => ({
      label: key.slice(5),
      value: doneByDay.get(key) ?? 0,
    }));

    return { todayGain, series };
  }, [dbCompleted]);

  return (
    <div className="app-container">
      {/* Header */}
      <AppHeader
        eyebrow="NovaRetail"
        title="Smart Action Board"
        right={
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-2">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={cityWeatherId}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  >
                    <WeatherPill
                      storeLabel={activeStoreLabel}
                      label={headerWeatherLabel}
                      onRefresh={refreshWeather}
                      onOpenDetails={openWeatherDetails}
                      refreshing={refreshingWeather}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {weatherUpdatedAt && (
                <span className="text-[11px] text-muted-foreground">Mis à jour à {formatHHMM(weatherUpdatedAt)}</span>
              )}
            </div>

            <button
              type="button"
              aria-label={`Profil (${firstName})`}
              onClick={() => navigate('/profile')}
              className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-sm"
            >
              <UserRound className="w-5 h-5" />
            </button>
          </div>
        }
      />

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
                  <p className="text-base font-semibold text-foreground">Bonjour {firstName} 👋</p>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${activeStoreLabel}:${cityWeatherId}:${headerWeatherLabel.kind}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                    >
                      <p className="text-sm text-muted-foreground">{briefLine(role, headerWeatherLabel.kind)}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          {role === 'manager' ? 'Manager' : 'Équipe'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />
                          Brief {briefTime}
                        </span>
                      </div>
                      {weatherError && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Météo indisponible (fallback). Appuie sur “Actualiser” pour réessayer.
                        </p>
                      )}
                    </motion.div>
                  </AnimatePresence>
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

              <PerformanceWidget todayGain={performance.todayGain} series={performance.series} />

              <Card
                className={
                  "rounded-2xl p-5 border border-border " +
                  (isLate ? 'bg-destructive/10' : 'bg-success/10')
                }
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className={"text-sm font-semibold " + (isLate ? 'text-destructive' : 'text-success')}>
                        Brief
                      </h3>
                      <span
                        className={
                          "text-xs font-medium px-2 py-0.5 rounded-full bg-background/60 border border-border " +
                          (isLate ? 'text-destructive' : 'text-success')
                        }
                      >
                        {isLate ? 'En retard' : 'À l’heure'}
                      </span>
                    </div>
                    <p className={"mt-1 text-sm " + (isLate ? 'text-destructive' : 'text-success')}>
                      {isLate ? `Brief prévu à ${briefTime} — démarre maintenant.` : `Brief prévu à ${briefTime} — tu es dans le timing.`}
                    </p>
                  </div>

                  <div className={"w-10 h-10 rounded-xl flex items-center justify-center shrink-0 " + (isLate ? 'bg-destructive/15' : 'bg-success/15')}>
                    <Clock className={"h-5 w-5 " + (isLate ? 'text-destructive' : 'text-success')} />
                  </div>
                </div>
              </Card>
            </motion.section>

            {/* Tâches du jour */}
            <section className="space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">Tâches du jour</h2>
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
                <h3 className="text-xl font-semibold text-foreground">Bravo {firstName} !</h3>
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

      {/* Drawer Détails météo */}
      <Sheet open={weatherDetailsOpen} onOpenChange={setWeatherDetailsOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <div className="space-y-4">
            <SheetHeader>
              <SheetTitle>Détails météo</SheetTitle>
              <SheetDescription>
                {activeStoreLabel} • {headerWeatherLabel.city}
              </SheetDescription>
            </SheetHeader>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Maintenant</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Température : <span className="font-medium text-foreground">{headerWeatherLabel.tempC}°C</span>
                    {weatherDetails?.apparentC != null ? (
                      <>
                        {' '}
                        • Ressenti : <span className="font-medium text-foreground">{weatherDetails.apparentC}°C</span>
                      </>
                    ) : null}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Dernière mise à jour : {weatherUpdatedAt ? formatHHMM(weatherUpdatedAt) : '—'}
                  </p>
                </div>

                <Button type="button" variant="secondary" size="sm" className="rounded-full" onClick={refreshWeather}>
                  Actualiser
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold text-foreground">Prochaines 3h</p>
              {weatherDetailsLoading ? (
                <p className="mt-2 text-sm text-muted-foreground">Chargement…</p>
              ) : weatherDetailsError ? (
                <p className="mt-2 text-sm text-muted-foreground">{weatherDetailsError}</p>
              ) : weatherDetails?.nextHours?.length ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {weatherDetails.nextHours.map((h) => (
                    <div key={h.time.toISOString()} className="rounded-xl bg-secondary px-3 py-2">
                      <p className="text-xs font-medium text-muted-foreground">{formatHHMM(h.time)}</p>
                      <p className="mt-1 text-sm font-semibold text-foreground">{h.tempC}°C</p>
                      <p className="text-xs text-muted-foreground">Ress. {h.apparentC}°C</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Aucune donnée.</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <Button type="button" variant="secondary" className="btn-thumb" onClick={() => setWeatherDetailsOpen(false)}>
                Fermer
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Index;

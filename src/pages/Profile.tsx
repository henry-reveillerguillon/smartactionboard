import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bell, MapPin, Store, User as UserIcon, ChevronLeft, PencilLine, Save, X, Settings, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { toast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { type CityWeather, WeatherCitySelect } from '@/components/WeatherCitySelect';
import {
  BRIEF_TIME_STORAGE_KEY,
  DISPLAY_NAME_STORAGE_KEY,
  FIRST_NAME_STORAGE_KEY,
  STORE_NAME_STORAGE_KEY,
  getStoredCityWeatherId,
  getStoredBriefTime,
  getStoredFirstName,
  getStoredStorePresetId,
  getStoredString,
  setStoredCityWeatherId,
  setStoredBriefTime,
  setStoredFirstName,
  setStoredStorePresetId,
  setStoredString,
} from '@/lib/weatherPrefs';
import { cityWeatherOptions } from '@/lib/weatherCities';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AppHeader } from '@/components/AppHeader';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { TeamManagementCard } from '@/components/TeamManagementCard';
import { useStores } from '@/hooks/useStores';

const profileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'Le prénom est requis')
    .max(30, '30 caractères maximum'),
  displayName: z
    .string()
    .trim()
    .min(1, 'Le nom d’affichage est requis')
    .max(60, '60 caractères maximum'),
  storeName: z
    .string()
    .trim()
    .max(80, '80 caractères maximum')
    .optional()
    .or(z.literal('')),
  briefTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, 'Format attendu : HH:MM')
    .refine((v) => {
      const [h, m] = v.split(':').map((n) => Number(n));
      return Number.isFinite(h) && Number.isFinite(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59;
    }, 'Heure invalide'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const Profile = () => {
  const navigate = useNavigate();
  const push = usePushNotifications();
  const { user, signOut } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, getStore, updateStoreCity, loading: storesLoading } = useStores();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [localDisplayName, setLocalDisplayName] = useState<string | null>(null);
  const [localStoreName, setLocalStoreName] = useState<string | null>(null);

  const cityOptions: CityWeather[] = useMemo(() => cityWeatherOptions, []);
  const [cityWeatherId, setCityWeatherId] = useState(() => getStoredCityWeatherId(cityOptions[0].id));

  const [activeStoreId, setActiveStoreId] = useState(() => getStoredStorePresetId('paris_opera'));

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: getStoredFirstName('Julie'),
      displayName: getStoredString(DISPLAY_NAME_STORAGE_KEY, 'Julie'),
      storeName: getStoredString(STORE_NAME_STORAGE_KEY, 'Paris-Opéra'),
      briefTime: getStoredBriefTime('08:30'),
    },
    mode: 'onChange',
  });

  const firstNameValue = form.watch('firstName');
  const storeNameValue = form.watch('storeName');
  const briefTimeValue = form.watch('briefTime');

  const onboarding = useMemo(() => {
    const steps = [
      { key: 'firstName', label: 'Prénom', ok: Boolean(firstNameValue?.trim()) },
      { key: 'role', label: 'Rôle', ok: !roleLoading && (role === 'manager' || role === 'equipe') },
      { key: 'store', label: 'Magasin', ok: Boolean((storeNameValue ?? '').trim()) },
      { key: 'city', label: 'Ville', ok: Boolean(cityWeatherId) },
      { key: 'time', label: 'Heure', ok: /^\d{2}:\d{2}$/.test(briefTimeValue ?? '') },
    ];
    const done = steps.filter((s) => s.ok).length;
    return { steps, done, total: steps.length, complete: done === steps.length };
  }, [briefTimeValue, cityWeatherId, firstNameValue, role, roleLoading, storeNameValue]);

  useEffect(() => {
    form.reset({
      firstName: getStoredFirstName('Julie'),
      displayName: getStoredString(DISPLAY_NAME_STORAGE_KEY, 'Julie'),
      storeName: getStoredString(STORE_NAME_STORAGE_KEY, 'Paris-Opéra'),
      briefTime: getStoredBriefTime('08:30'),
    });
    setLocalDisplayName(getStoredString(DISPLAY_NAME_STORAGE_KEY, 'Julie'));
    setLocalStoreName(getStoredString(STORE_NAME_STORAGE_KEY, 'Paris-Opéra'));
  }, [form]);

  // simple mock KPIs for the POC
  const completedToday = 1;
  const revenueToday = 165;

  const displayName = localDisplayName || 'Julie';
  const storeName = localStoreName || 'Paris-Opéra';

  const applyActiveStore = (presetId: string) => {
    const valid = z.string().min(1).max(60).safeParse(presetId);
    if (!valid.success) return;
    const preset = getStore(presetId);
    if (!preset) return;

    setActiveStoreId(preset.id);
    setStoredStorePresetId(preset.id);

    setStoredString(STORE_NAME_STORAGE_KEY, preset.label);
    setLocalStoreName(preset.label);
    form.setValue('storeName', preset.label, { shouldValidate: true, shouldDirty: true });

    setCityWeatherId(preset.city_id);
    setStoredCityWeatherId(preset.city_id);

    toast({ title: 'Magasin actif', description: `${preset.label} — brief & météo mis à jour.` });
  };

  const assignCityToActiveStore = async () => {
    if (role !== 'manager') return;
    const store = getStore(activeStoreId);
    if (!store) return;
    try {
      await updateStoreCity(store.id, cityWeatherId);
      toast({ title: 'Ville assignée', description: `${store.label} → ${cityWeatherId}` });
    } catch (e) {
      console.error('assign city failed', e);
      toast({ title: 'Échec', description: 'Impossible de mettre à jour la ville de ce magasin.' });
    }
  };

  const onSubmit = async (values: ProfileFormValues) => {
    setSaving(true);
    try {
      const nextFirstName = values.firstName.trim();
      const nextDisplay = values.displayName.trim();
      const nextStore = (values.storeName ?? '').trim();
      const nextBriefTime = values.briefTime.trim();

      setStoredFirstName(nextFirstName);
      setStoredString(DISPLAY_NAME_STORAGE_KEY, nextDisplay);
      setStoredString(STORE_NAME_STORAGE_KEY, nextStore);
      setStoredBriefTime(nextBriefTime);

      setLocalDisplayName(nextDisplay);
      setLocalStoreName(nextStore);
      toast({ title: 'Profil mis à jour', description: 'Enregistré sur cet appareil (POC).' });
      setEditing(false);
    } catch (e: any) {
      console.error('profile update failed', e);
      toast({ title: 'Échec de la mise à jour', description: 'Veuillez réessayer.' });
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = role === 'manager' ? 'Manager' : 'Équipe';

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/auth', { replace: true });
    } catch (e) {
      console.error('signOut failed', e);
      toast({ title: 'Déconnexion impossible', description: 'Veuillez réessayer.' });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="app-container">
      <AppHeader
        eyebrow="Profil"
        title={displayName}
        subtitle={roleLoading ? 'Chargement…' : `${roleLabel} • ${storeName}`}
        left={
          <button
            onClick={() => navigate(-1)}
            className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Retour"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        }
        right={
          <div className="w-[240px] max-w-[60vw]">
            <p className="text-xs text-muted-foreground mb-1">Magasin actif</p>
            <Select value={activeStoreId} onValueChange={applyActiveStore}>
              <SelectTrigger className="h-9 w-full rounded-full bg-secondary">
                <SelectValue placeholder="Sélectionner" />
              </SelectTrigger>
              <SelectContent>
                {stores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <main className="px-5 py-6 space-y-4">
        {role === 'manager' && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card rounded-2xl p-5 border border-border"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                    <Settings className="w-4 h-4 text-foreground" />
                  </div>
                  <h2 className="font-semibold text-foreground">Magasins</h2>
                </div>
                <p className="text-sm text-muted-foreground mt-2">Créer / renommer des magasins et régler leur ville.</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/stores')}>Ouvrir</Button>
            </div>
          </motion.section>
        )}
        {!onboarding.complete && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card rounded-2xl p-5 border border-border"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-semibold text-foreground">Onboarding (20s)</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {onboarding.done}/{onboarding.total} réglages pour personnaliser ton brief.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditing(true);
                  toast({ title: 'Onboarding', description: 'Complète les champs ci-dessous.' });
                }}
              >
                Compléter
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {onboarding.steps.map((s) => (
                <div
                  key={s.key}
                  className={
                    "rounded-xl border border-border px-3 py-2 text-sm flex items-center justify-between " +
                    (s.ok ? 'bg-success/10' : 'bg-secondary')
                  }
                >
                  <span className="text-foreground">{s.label}</span>
                  <span className={"text-xs font-medium " + (s.ok ? 'text-success' : 'text-muted-foreground')}>
                    {s.ok ? 'OK' : 'À faire'}
                  </span>
                </div>
              ))}
            </div>
          </motion.section>
        )}

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">Nom</p>
                  <p className="font-semibold text-foreground truncate">
                    {displayName}
                    <span className="text-muted-foreground font-medium"> — {roleLabel}</span>
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <Store className="w-4 h-4" />
                    <span className="truncate">{storeName}</span>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing((v) => !v)}
                  aria-label={editing ? 'Fermer l’édition' : 'Modifier le profil'}
                  className="text-muted-foreground"
                >
                  {editing ? <X className="w-5 h-5" /> : <PencilLine className="w-5 h-5" />}
                </Button>
              </div>

              {editing && (
                <div className="mt-4">
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Prénom</FormLabel>
                            <FormControl>
                              <Input placeholder="Ex : Julie" autoComplete="given-name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="displayName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nom d’affichage</FormLabel>
                            <FormControl>
                              <Input placeholder="Ex : Responsable Magasin" autoComplete="name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="storeName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Magasin</FormLabel>
                            <FormControl>
                              <Input placeholder="Ex : Paris-Opéra" autoComplete="organization" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="briefTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Heure de brief</FormLabel>
                            <FormControl>
                              <Input type="time" step={60} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            form.reset({
                              firstName: getStoredFirstName('Julie'),
                              displayName: getStoredString(DISPLAY_NAME_STORAGE_KEY, 'Julie'),
                              storeName: getStoredString(STORE_NAME_STORAGE_KEY, 'Paris-Opéra'),
                              briefTime: getStoredBriefTime('08:30'),
                            });
                            setEditing(false);
                          }}
                          disabled={saving}
                        >
                          Annuler
                        </Button>
                        <Button type="submit" disabled={saving || !form.formState.isValid}>
                          <Save className="w-4 h-4 mr-2" />
                          {saving ? 'Enregistrement…' : 'Enregistrer'}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </div>
              )}
            </div>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <UserIcon className="w-4 h-4 text-primary" />
                </div>
                <h2 className="font-semibold text-foreground">Rôle</h2>
              </div>
              <p className="text-sm text-muted-foreground mt-2">Ajuste le ton du brief (Manager vs Adjoint).</p>
            </div>
          </div>

          <div className="mt-4">
            <Label>Fonction</Label>
            {roleLoading ? (
              <div className="mt-2 h-10 w-full rounded-xl bg-secondary" />
            ) : role === 'equipe' ? (
              <div className="mt-2 rounded-xl border border-border bg-secondary px-3 py-2 text-sm text-muted-foreground">
                Équipe (verrouillé)
              </div>
            ) : (
              <div className="mt-2 rounded-xl border border-border bg-secondary px-3 py-2 text-sm text-foreground">
                Manager (droits de gestion)
              </div>
            )}
          </div>
        </motion.section>

        {role === 'manager' && user?.id && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.07 }}
          >
            <TeamManagementCard managerUserId={user.id} />
          </motion.div>
        )}

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.09 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-foreground" />
                </div>
                <h2 className="font-semibold text-foreground">Ville (météo)</h2>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Définit la météo affichée sur la Home et adapte le brief.
              </p>
            </div>
          </div>

          <div className="mt-4">
            <Label>Magasin → Ville</Label>
            <p className="text-xs text-muted-foreground mt-1">Choisis un magasin pour régler automatiquement la ville météo.</p>
            <div className="mt-2">
              <Select value={activeStoreId} onValueChange={applyActiveStore}>
                <SelectTrigger className="h-10 w-full rounded-xl bg-secondary">
                  <SelectValue placeholder="Sélectionner un magasin" />
                </SelectTrigger>
                <SelectContent>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4">
            <Label>Ville</Label>
            <div className="mt-2">
              <WeatherCitySelect
                value={cityWeatherId}
                options={cityOptions}
                onChange={(id) => {
                  const valid = z.string().min(1).max(40).safeParse(id);
                  if (!valid.success) return;
                  setCityWeatherId(id);
                  setStoredCityWeatherId(id);
                  toast({ title: 'Ville mise à jour', description: 'Retourne sur la Home pour voir la météo.' });
                }}
              />
            </div>
            {role === 'manager' && (
              <div className="mt-3">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={storesLoading}
                  onClick={assignCityToActiveStore}
                >
                  Assigner cette ville au magasin
                </Button>
              </div>
            )}
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-info/10 flex items-center justify-center">
                  <Bell className="w-4 h-4 text-info" />
                </div>
                <h2 className="font-semibold text-foreground">Notifications</h2>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Alertes de rupture urgente (même app fermée).
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Statut : {push.subscribed ? 'activées' : push.permission === 'denied' ? 'bloquées' : 'non activées'}
              </p>
            </div>

            <Button
              variant="secondary"
              size="sm"
              disabled={!push.supported || push.loading || push.permission === 'denied' || push.subscribed}
              onClick={push.enable}
            >
              {push.subscribed ? 'Activées' : push.permission === 'denied' ? 'Bloquées' : 'Activer'}
            </Button>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <h2 className="font-semibold text-foreground">Historique (aujourd’hui)</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">Actions terminées</p>
              <p className="text-2xl font-bold text-foreground mt-1">{completedToday}</p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">Revenu sécurisé</p>
              <p className="text-2xl font-bold text-foreground mt-1">€{revenueToday}</p>
            </div>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-foreground">Compte</h2>
              <p className="text-sm text-muted-foreground mt-1 truncate">
                {user?.email ?? '—'}
              </p>
            </div>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={signingOut}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Se déconnecter
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Se déconnecter ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Vous devrez vous reconnecter pour accéder à l’application.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction onClick={handleSignOut}>
                    Déconnexion
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </motion.section>
      </main>
    </div>
  );
};

export default Profile;

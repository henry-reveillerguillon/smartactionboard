import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Plus, Search, Store as StoreIcon } from 'lucide-react';
import { z } from 'zod';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useStores } from '@/hooks/useStores';
import { useUserRole } from '@/hooks/useUserRole';
import { toast } from '@/hooks/use-toast';
import { cityWeatherOptions } from '@/lib/weatherCities';
import type { CityWeather } from '@/components/WeatherCitySelect';
import { WeatherCitySelect } from '@/components/WeatherCitySelect';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const storeIdSchema = z
  .string()
  .trim()
  .min(1, 'ID requis')
  .max(60, '60 caractères max')
  .regex(/^[a-z0-9][a-z0-9_-]*$/i, 'Format: lettres/chiffres + - ou _');

const storeLabelSchema = z.string().trim().min(1, 'Nom requis').max(80, '80 caractères max');
const cityIdSchema = z.string().trim().min(1).max(40);

function slugifyId(label: string) {
  const base = label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const candidate = base || 'magasin';
  return candidate.slice(0, 60);
}

type Draft = {
  label: string;
  city_id: string;
};

export default function Stores() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, loading: storesLoading, createStore, updateStore } = useStores();

  const cityOptions: CityWeather[] = useMemo(() => cityWeatherOptions, []);
  const [q, setQ] = useState('');

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newId, setNewId] = useState('');
  const [newCityId, setNewCityId] = useState(cityOptions[0]?.id ?? '');

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
  }, [authLoading, navigate, user]);

  const isManager = role === 'manager';

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return stores;
    return stores.filter((s) => {
      const hay = `${s.id} ${s.label} ${s.city_id}`.toLowerCase();
      return hay.includes(term);
    });
  }, [q, stores]);

  const getDraft = (id: string) => drafts[id];
  const isDirty = (id: string) => {
    const store = stores.find((s) => s.id === id);
    const d = drafts[id];
    if (!store || !d) return false;
    return store.label !== d.label || store.city_id !== d.city_id;
  };

  const setDraft = (id: string, patch: Partial<Draft>) => {
    const store = stores.find((s) => s.id === id);
    if (!store) return;
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        label: prev[id]?.label ?? store.label,
        city_id: prev[id]?.city_id ?? store.city_id,
        ...patch,
      },
    }));
  };

  const resetDraft = (id: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const openConfirmSave = (id: string) => {
    if (!isManager) return;
    if (!isDirty(id)) return;
    setPendingId(id);
  };

  const doSave = async () => {
    if (!pendingId) return;
    const store = stores.find((s) => s.id === pendingId);
    const draft = getDraft(pendingId);
    if (!store || !draft) return;

    // Validate before sending
    const labelParsed = storeLabelSchema.safeParse(draft.label);
    const cityParsed = cityIdSchema.safeParse(draft.city_id);
    if (!labelParsed.success || !cityParsed.success) {
      toast({ title: 'Champs invalides', description: 'Vérifie le nom et la ville.' });
      return;
    }

    setSaving(true);
    try {
      await updateStore(store.id, {
        label: labelParsed.data,
        city_id: cityParsed.data,
      });
      resetDraft(store.id);
      toast({ title: 'Magasin mis à jour', description: store.label });
    } catch (e) {
      console.error('store update failed', e);
      toast({ title: 'Échec', description: 'Impossible d’enregistrer les changements.' });
    } finally {
      setSaving(false);
      setPendingId(null);
    }
  };

  const startCreate = () => {
    if (!isManager) return;
    setNewLabel('');
    setNewId('');
    setNewCityId(cityOptions[0]?.id ?? '');
    setCreateOpen(true);
  };

  const onNewLabelChange = (v: string) => {
    setNewLabel(v);
    if (!newId) setNewId(slugifyId(v));
  };

  const submitCreate = async () => {
    if (!isManager) return;
    const idParsed = storeIdSchema.safeParse(newId);
    const labelParsed = storeLabelSchema.safeParse(newLabel);
    const cityParsed = cityIdSchema.safeParse(newCityId);
    if (!idParsed.success || !labelParsed.success || !cityParsed.success) {
      toast({ title: 'Champs invalides', description: 'Vérifie ID, nom et ville.' });
      return;
    }

    setSaving(true);
    try {
      await createStore({ id: idParsed.data, label: labelParsed.data, city_id: cityParsed.data });
      toast({ title: 'Magasin créé', description: labelParsed.data });
      setCreateOpen(false);
    } catch (e) {
      console.error('create store failed', e);
      toast({ title: 'Échec', description: 'Impossible de créer ce magasin (ID déjà pris ?).' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-container">
      <AppHeader
        title="Magasins"
        subtitle={storesLoading ? 'Chargement…' : `${filtered.length} magasin${filtered.length > 1 ? 's' : ''}`}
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
          <div className="flex w-full items-center justify-end gap-2">
            {isManager && (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" onClick={startCreate}>
                    <Plus className="w-4 h-4 mr-2" />
                    Nouveau
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Créer un magasin</DialogTitle>
                    <DialogDescription>
                      Crée un magasin et assigne sa ville (météo) utilisée dans l’app.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="grid gap-4">
                    <div className="grid gap-2">
                      <Label>Nom</Label>
                      <Input
                        value={newLabel}
                        onChange={(e) => onNewLabelChange(e.target.value)}
                        placeholder="Ex : Paris-Opéra"
                        autoComplete="off"
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label>ID (technique)</Label>
                      <Input
                        value={newId}
                        onChange={(e) => setNewId(e.target.value)}
                        placeholder="Ex : paris_opera"
                        autoComplete="off"
                      />
                      <p className="text-xs text-muted-foreground">
                        Lettres/chiffres, tiret ou underscore (utilisé pour les assignations d’équipe).
                      </p>
                    </div>

                    <div className="grid gap-2">
                      <Label>Ville</Label>
                      <WeatherCitySelect value={newCityId} options={cityOptions} onChange={setNewCityId} />
                    </div>
                  </div>

                  <DialogFooter>
                    <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>
                      Annuler
                    </Button>
                    <Button onClick={submitCreate} disabled={saving}>
                      Créer
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <main className="px-5 py-6 space-y-4">
        {!roleLoading && !isManager && (
          <section className="bg-card rounded-2xl p-5 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                <StoreIcon className="w-5 h-5 text-muted-foreground" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Accès restreint</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Cette page est réservée aux Managers.
                </p>
              </div>
            </div>
          </section>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher (id, nom, ville)"
            autoComplete="off"
          />
        </div>

        <section className="space-y-3">
          {storesLoading ? (
            <div className="text-center py-8 text-muted-foreground">Chargement…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">Aucun magasin.</div>
          ) : (
            filtered.map((s) => {
              const d = drafts[s.id] ?? { label: s.label, city_id: s.city_id };
              const dirty = isDirty(s.id);
              return (
                <div key={s.id} className="bg-card rounded-2xl p-5 border border-border">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground">ID</p>
                      <p className="font-semibold text-foreground truncate">{s.id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!isManager}
                        onClick={() => navigate(`/stores/${s.id}`)}
                      >
                        Détail
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!dirty || !isManager || saving}
                        onClick={() => openConfirmSave(s.id)}
                      >
                        Enregistrer
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!dirty || saving}
                        onClick={() => resetDraft(s.id)}
                        className="text-muted-foreground"
                      >
                        Annuler
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4">
                    <div className="grid gap-2">
                      <Label>Nom</Label>
                      <Input
                        value={d.label}
                        onChange={(e) => setDraft(s.id, { label: e.target.value })}
                        disabled={!isManager}
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label>Ville</Label>
                      <div className={!isManager ? 'opacity-60 pointer-events-none' : undefined}>
                        <WeatherCitySelect
                          value={d.city_id}
                          options={cityOptions}
                          onChange={(id) => setDraft(s.id, { city_id: id })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </main>

      <AlertDialog open={pendingId !== null} onOpenChange={(open) => !open && setPendingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer les changements</AlertDialogTitle>
            <AlertDialogDescription>
              Voulez-vous enregistrer les modifications pour ce magasin ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={doSave}>
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

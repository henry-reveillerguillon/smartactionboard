import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Bell,
  Store,
  User as UserIcon,
  ChevronLeft,
  PencilLine,
  Save,
  X,
  LogOut,
  ClipboardList,
  Trash2,
} from 'lucide-react';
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
import { AppHeader } from '@/components/AppHeader';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { useStores } from '@/hooks/useStores';
import { TeamManagementCard } from '@/components/TeamManagementCard';
import { supabase } from '@/integrations/supabase/client';
import { useBriefRole } from '@/hooks/useBriefRole';
import { useActions } from '@/hooks/useActions';

const profileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'Le prénom est requis')
    .max(30, '30 caractères maximum'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const Profile = () => {
  const navigate = useNavigate();
  const push = usePushNotifications();
  const { user, profile, loading: authLoading, refreshProfile, signOut } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { briefRole, setBriefRole, loading: briefRoleLoading } = useBriefRole();
  const { stores, getStore } = useStores();
  const { actions, loading: actionsLoading } = useActions();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: '',
    },
    mode: 'onChange',
  });

  const firstNameValue = form.watch('firstName');

  useEffect(() => {
    form.reset({ firstName: (profile?.first_name ?? '').trim() });
  }, [form]);

  useEffect(() => {
    form.reset({ firstName: (profile?.first_name ?? '').trim() });
  }, [form, profile?.first_name]);

  const onSubmit = async (values: ProfileFormValues) => {
    setSaving(true);
    try {
      const nextFirstName = values.firstName.trim();

      if (!user) return;
      const { error } = await supabase
        .from('profiles')
        .update({ first_name: nextFirstName })
        .eq('user_id', user.id);
      if (error) throw error;

      await refreshProfile();
      toast({ title: 'Profil mis à jour', description: 'Prénom synchronisé.' });
      setEditing(false);
    } catch (e: any) {
      console.error('profile update failed', e);
      toast({ title: 'Échec de la mise à jour', description: 'Veuillez réessayer.' });
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = role === 'manager' ? 'Manager' : 'Équipe';

  const store = useMemo(() => {
    const storeId = (profile?.store_id ?? '').trim();
    if (!storeId) return null;
    return getStore(storeId);
  }, [getStore, profile?.store_id]);

  const storeName = store?.label ?? '—';
  const displayName = useMemo(() => {
    const fn = (profile?.first_name ?? '').trim();
    if (fn) return fn;
    const dn = (profile?.display_name ?? '').trim();
    if (dn) return dn;
    return user?.email?.split('@')[0] ?? 'Profil';
  }, [profile?.display_name, profile?.first_name, user?.email]);

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const todayDone = useMemo(
    () => actions.filter((a) => (a.day ?? '').slice(0, 10) === todayKey && a.status === 'done'),
    [actions, todayKey],
  );
  const todayRevenue = useMemo(
    () => todayDone.reduce((sum, a) => sum + (typeof a.revenue_impact === 'number' ? a.revenue_impact : 0), 0),
    [todayDone],
  );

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
        title={authLoading ? 'Chargement…' : displayName}
        subtitle={roleLoading || authLoading ? 'Chargement…' : `${roleLabel} • ${storeName}`}
        left={
          <button
            onClick={() => navigate(-1)}
            className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Retour"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        }
        right={null}
      />

      <main className="px-5 py-6 space-y-4">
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
                    {authLoading ? (
                      <span className="inline-block h-5 w-40 rounded bg-secondary animate-pulse" />
                    ) : (
                      displayName
                    )}
                    <span className="text-muted-foreground font-medium"> — {roleLabel}</span>
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <Store className="w-4 h-4" />
                    {stores.length === 0 ? (
                      <span className="inline-block h-4 w-32 rounded bg-secondary animate-pulse" />
                    ) : (
                      <span className="truncate">{storeName}</span>
                    )}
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

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            form.reset({
                              firstName: (profile?.first_name ?? '').trim(),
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
                <h2 className="font-semibold text-foreground">Ton du brief</h2>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Change le style d’écriture (sans impact sur les droits).
              </p>
            </div>
          </div>

          <div className="mt-4">
            <Label>Mode</Label>
            {briefRoleLoading ? (
              <div className="mt-2 h-10 w-full rounded-xl bg-secondary animate-pulse" />
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={briefRole === 'manager' ? 'default' : 'secondary'}
                  onClick={() => setBriefRole('manager')}
                >
                  Manager
                </Button>
                <Button
                  type="button"
                  variant={briefRole === 'equipe' ? 'default' : 'secondary'}
                  onClick={() => setBriefRole('equipe')}
                >
                  Équipe
                </Button>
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
            <section className="bg-card rounded-2xl p-5 border border-border mb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <ClipboardList className="w-4 h-4 text-primary" />
                    </div>
                    <h2 className="font-semibold text-foreground">Demandes de rôle</h2>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Approuver ou refuser les demandes “manager”.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => navigate('/role-requests')}>
                  Ouvrir
                </Button>
              </div>
            </section>
            <TeamManagementCard managerUserId={user.id} />
          </motion.div>
        )}

        {/* Section “Ville (météo)” supprimée du Profil. La ville météo est désormais pilotée automatiquement par le magasin actif. */}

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
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-semibold text-foreground">Historique</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {actionsLoading ? 'Chargement…' : `Aujourd’hui : ${todayDone.length} actions • +${todayRevenue}€`}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/stats')}>
              Ouvrir
            </Button>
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

            <div className="flex items-center gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="secondary" disabled={deleting}>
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

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={deleting || signingOut}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Supprimer
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Supprimer votre compte ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Cette action est irréversible. Vos données (profil, actions, notifications) seront supprimées.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        if (!user) return;
                        setDeleting(true);
                        try {
                          const { error } = await supabase.functions.invoke('delete-account', {
                            body: {},
                          });
                          if (error) throw error;
                          await signOut();
                          navigate('/auth', { replace: true });
                        } catch (e) {
                          console.error('delete account failed', e);
                          toast({
                            title: 'Suppression impossible',
                            description: 'Veuillez réessayer.',
                            variant: 'destructive',
                          });
                        } finally {
                          setDeleting(false);
                        }
                      }}
                    >
                      Supprimer définitivement
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </motion.section>
      </main>
    </div>
  );
};

export default Profile;

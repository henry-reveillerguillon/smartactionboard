import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, Bell, Store, User as UserIcon, ChevronLeft, PencilLine, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import BottomNav from '@/components/BottomNav';
import { useAuth } from '@/hooks/useAuth';
import { useActions } from '@/hooks/useActions';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const profileSchema = z.object({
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
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const Profile = () => {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { actions } = useActions();
  const push = usePushNotifications();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localDisplayName, setLocalDisplayName] = useState<string | null>(null);
  const [localStoreName, setLocalStoreName] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: profile?.display_name || user?.email?.split('@')[0] || '',
      storeName: profile?.store_name || '',
    },
    mode: 'onChange',
  });

  useEffect(() => {
    form.reset({
      displayName: profile?.display_name || user?.email?.split('@')[0] || '',
      storeName: profile?.store_name || '',
    });
    setLocalDisplayName(profile?.display_name ?? null);
    setLocalStoreName(profile?.store_name ?? null);
  }, [form, profile?.display_name, profile?.store_name, user?.email]);

  const today = new Date().toISOString().slice(0, 10);
  const todaysActions = useMemo(() => actions.filter(a => (a.day ? a.day === today : true)), [actions, today]);
  const completedToday = useMemo(() => todaysActions.filter(a => a.status === 'done').length, [todaysActions]);
  const revenueToday = useMemo(
    () => todaysActions.filter(a => a.status === 'done').reduce((s, a) => s + (a.revenue_impact || 120), 0),
    [todaysActions]
  );

  const displayName = (localDisplayName ?? profile?.display_name) || user?.email?.split('@')[0] || 'Responsable';
  const storeName = (localStoreName ?? profile?.store_name) || 'Magasin';

  const onSubmit = async (values: ProfileFormValues) => {
    if (!user) {
      toast({ title: 'Non connecté', description: 'Connectez-vous pour modifier votre profil.' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        user_id: user.id,
        display_name: values.displayName.trim(),
        store_name: (values.storeName ?? '').trim() || null,
      };

      const { error } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (error) throw error;

      setLocalDisplayName(payload.display_name);
      setLocalStoreName((payload.store_name as string | null) ?? '');
      toast({ title: 'Profil mis à jour', description: 'Vos informations ont été enregistrées.' });
      setEditing(false);
    } catch (e: any) {
      console.error('profile update failed', e);
      toast({ title: 'Échec de la mise à jour', description: 'Veuillez réessayer.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth', { replace: true });
  };

  return (
    <div className="app-container">
      <header className="safe-top px-5 pb-4 bg-card border-b border-border">
        <div className="flex items-start justify-between">
          <div>
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors py-2 -ml-2"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="font-medium">Retour</span>
            </button>
            <h1 className="text-2xl font-bold text-foreground">Mon profil</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Compte & préférences</p>
          </div>
          <Button variant="ghost" size="icon" onClick={handleSignOut} className="text-muted-foreground" aria-label="Déconnexion">
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </header>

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
                  <p className="font-semibold text-foreground truncate">{displayName}</p>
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

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            form.reset({
                              displayName: profile?.display_name || user?.email?.split('@')[0] || '',
                              storeName: profile?.store_name || '',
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
      </main>

      <BottomNav
        active="home"
        onNavigate={(item) => {
          if (item === 'home') navigate('/');
          else if (item === 'stats') navigate('/stats');
          else if (item === 'notifications') navigate('/notifications');
        }}
      />
    </div>
  );
};

export default Profile;

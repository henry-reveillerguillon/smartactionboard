import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, Bell, Store, User as UserIcon, ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import BottomNav from '@/components/BottomNav';
import { useAuth } from '@/hooks/useAuth';
import { useActions } from '@/hooks/useActions';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const Profile = () => {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { actions } = useActions();
  const push = usePushNotifications();

  const today = new Date().toISOString().slice(0, 10);
  const todaysActions = useMemo(() => actions.filter(a => (a.day ? a.day === today : true)), [actions, today]);
  const completedToday = useMemo(() => todaysActions.filter(a => a.status === 'done').length, [todaysActions]);
  const revenueToday = useMemo(
    () => todaysActions.filter(a => a.status === 'done').reduce((s, a) => s + (a.revenue_impact || 120), 0),
    [todaysActions]
  );

  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Responsable';
  const storeName = profile?.store_name || 'Magasin';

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
              <p className="text-sm text-muted-foreground">Nom</p>
              <p className="font-semibold text-foreground truncate">{displayName}</p>
              <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <Store className="w-4 h-4" />
                <span className="truncate">{storeName}</span>
              </div>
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

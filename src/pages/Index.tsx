import { useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import BottomNav from '@/components/BottomNav';
import ProgressWidget from '@/components/ProgressWidget';
import ActionCard from '@/components/ActionCard';
import ActionDetail from '@/components/ActionDetail';
import SuccessToast from '@/components/SuccessToast';
import { useAuth } from '@/hooks/useAuth';
import { useActions } from '@/hooks/useActions';
import { useDailyActionGenerator } from '@/hooks/useDailyActionGenerator';
import { Action } from '@/types/action';
import { Sparkles, LogOut, Loader2, CircleUserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';

const Index = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { actions, loading: actionsLoading, updateActionStatus, refetch } = useActions();
  
  const [selectedAction, setSelectedAction] = useState<Action | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const todaysActions = actions.filter(a => (a.day ? a.day === today : true));
  const pendingActions = todaysActions.filter(a => a.status === 'pending');
  const completedActions = todaysActions.filter(a => a.status === 'done');

  const { generate: generateDailyActions, loading: generating } = useDailyActionGenerator({
    onGenerated: async () => {
      await refetch();
    }
  });

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const triggerConfetti = useCallback(() => {
    const count = 200;
    const defaults = {
      origin: { y: 0.7 },
      zIndex: 1000,
    };

    function fire(particleRatio: number, opts: confetti.Options) {
      confetti({
        ...defaults,
        ...opts,
        particleCount: Math.floor(count * particleRatio),
      });
    }

    fire(0.25, {
      spread: 26,
      startVelocity: 55,
      colors: ['#22c55e', '#3b82f6', '#6366f1'],
    });
    fire(0.2, {
      spread: 60,
      colors: ['#22c55e', '#3b82f6'],
    });
    fire(0.35, {
      spread: 100,
      decay: 0.91,
      scalar: 0.8,
      colors: ['#22c55e', '#3b82f6', '#6366f1'],
    });
    fire(0.1, {
      spread: 120,
      startVelocity: 25,
      decay: 0.92,
      scalar: 1.2,
      colors: ['#22c55e'],
    });
    fire(0.1, {
      spread: 120,
      startVelocity: 45,
      colors: ['#3b82f6'],
    });
  }, []);

  const handleComplete = useCallback(async () => {
    if (!selectedAction) return;

    await updateActionStatus(selectedAction.id, 'done');
    setSelectedAction(null);
    triggerConfetti();

    // Show toast
    const revenue = selectedAction.revenue_impact || 120;
    setToastMessage(`+€${revenue} de revenu potentiel sécurisé`);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  }, [selectedAction, updateActionStatus, triggerConfetti]);

  const handleDelegate = useCallback(async () => {
    if (!selectedAction) return;

    await updateActionStatus(selectedAction.id, 'delegated');
    setSelectedAction(null);
  }, [selectedAction, updateActionStatus]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth', { replace: true });
  };

  if (authLoading || actionsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const displayName = profile?.display_name || user.email?.split('@')[0] || 'Manager';
  const storeName = profile?.store_name || 'Paris-Opéra';

  return (
    <div className="app-container">
      {/* Header */}
      <header className="safe-top px-5 pb-4 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Bonjour {displayName}
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Magasin : {storeName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/profile')}
              className="text-muted-foreground"
              aria-label="Mon profil"
            >
              <CircleUserRound className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              className="text-muted-foreground"
              aria-label="Déconnexion"
            >
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-5 py-6 space-y-6">
        {/* Progress Widget */}
        <ProgressWidget completed={completedActions.length} total={todaysActions.length || 3} />

        {/* The Daily 3 */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">
              Vos 3 actions du jour
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground" aria-label="Actions en attente">
                {pendingActions.length} en attente
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={generateDailyActions}
                disabled={generating}
                className="text-primary"
              >
                <Sparkles className="w-4 h-4 mr-1" />
                {generating ? 'Génération…' : 'Régénérer'}
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {todaysActions.map((action, index) => (
              <ActionCard
                key={action.id}
                action={action}
                index={index}
                onClick={() => action.status === 'pending' && setSelectedAction(action)}
              />
            ))}
          </div>
        </section>

        {/* All done state */}
        {pendingActions.length === 0 && todaysActions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8"
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success/10 flex items-center justify-center">
              <span className="text-3xl">🎉</span>
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Tout est à jour
            </h3>
            <p className="text-muted-foreground">
              Vous avez terminé toutes vos actions du jour.
            </p>
          </motion.div>
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav active="home" onNavigate={(item) => {
        if (item === 'stats') navigate('/stats');
        else if (item === 'notifications') navigate('/notifications');
      }} />

      {/* Action Detail Overlay */}
      <AnimatePresence>
        {selectedAction && (
          <ActionDetail
            action={selectedAction}
            onBack={() => setSelectedAction(null)}
            onComplete={handleComplete}
            onDelegate={handleDelegate}
          />
        )}
      </AnimatePresence>

      {/* Success Toast */}
      <SuccessToast show={showToast} message={toastMessage} />
    </div>
  );
};

export default Index;

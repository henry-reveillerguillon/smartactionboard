import { useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import BottomNav from '@/components/BottomNav';
import ProgressWidget from '@/components/ProgressWidget';
import ActionCard from '@/components/ActionCard';
import ActionDetail from '@/components/ActionDetail';
import SuccessToast from '@/components/SuccessToast';
import { initialActions } from '@/data/actions';
import { Action } from '@/types/action';
import { Sparkles } from 'lucide-react';

const Index = () => {
  const [activeNav, setActiveNav] = useState<'home' | 'stats' | 'notifications'>('home');
  const [actions, setActions] = useState<Action[]>(initialActions);
  const [selectedAction, setSelectedAction] = useState<Action | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const pendingActions = actions.filter(a => a.status === 'pending');
  const completedCount = actions.filter(a => a.status === 'done').length;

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

  const handleComplete = useCallback(() => {
    if (!selectedAction) return;

    setActions(prev =>
      prev.map(a =>
        a.id === selectedAction.id ? { ...a, status: 'done' as const } : a
      )
    );

    setSelectedAction(null);
    triggerConfetti();

    // Show toast
    setToastMessage('+120€ potential revenue secured!');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  }, [selectedAction, triggerConfetti]);

  const handleDelegate = useCallback(() => {
    if (!selectedAction) return;

    setActions(prev =>
      prev.map(a =>
        a.id === selectedAction.id ? { ...a, status: 'delegated' as const } : a
      )
    );

    setSelectedAction(null);
  }, [selectedAction]);

  return (
    <div className="app-container">
      {/* Header */}
      <header className="safe-top px-5 pb-4 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Hello Julie 👋
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Store: Paris-Opéra
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-5 py-6 space-y-6">
        {/* Progress Widget */}
        <ProgressWidget completed={completedCount} total={actions.length} />

        {/* The Daily 3 */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">
              Your Daily 3
            </h2>
            <span className="text-sm text-muted-foreground">
              {pendingActions.length} pending
            </span>
          </div>

          <div className="space-y-3">
            {actions.map((action, index) => (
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
        {pendingActions.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8"
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success/10 flex items-center justify-center">
              <span className="text-3xl">🎉</span>
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              All caught up!
            </h3>
            <p className="text-muted-foreground">
              You've completed all your daily actions. Great work!
            </p>
          </motion.div>
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav active={activeNav} onNavigate={setActiveNav} />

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

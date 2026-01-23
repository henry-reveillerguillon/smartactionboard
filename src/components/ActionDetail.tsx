import { motion } from 'framer-motion';
import { ArrowLeft, AlertTriangle, User, TrendingUp, Lightbulb } from 'lucide-react';
import { Action, ActionCategory } from '@/types/action';
import { Button } from '@/components/ui/button';

interface ActionDetailProps {
  action: Action;
  onBack: () => void;
  onComplete: () => void;
  onDelegate: () => void;
}

const categoryIcons: Record<ActionCategory, typeof AlertTriangle> = {
  STOCK: AlertTriangle,
  CLIENT: User,
  MERCH: TrendingUp,
};

const categoryLabels: Record<ActionCategory, string> = {
  STOCK: 'Stock Alert',
  CLIENT: 'Client Priority',
  MERCH: 'Merchandising',
};

const ActionDetail = ({ action, onBack, onComplete, onDelegate }: ActionDetailProps) => {
  const CategoryIcon = categoryIcons[action.category];

  return (
    <motion.div
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 bg-background z-50 flex flex-col mx-auto w-full max-w-md md:max-w-2xl lg:max-w-4xl"
    >
      {/* Header */}
      <header className="safe-top px-4 pb-4 bg-card border-b border-border">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors py-2 -ml-2"
        >
          <ArrowLeft size={20} />
          <span className="font-medium">Back</span>
        </button>
        <h1 className="text-xl font-bold text-foreground mt-2">{action.title}</h1>
        <p className="text-muted-foreground">{action.subtitle}</p>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 space-y-6">
        {/* Context Section - The Why */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <CategoryIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground mb-1">
                {categoryLabels[action.category]}
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                {action.reason}
              </p>
            </div>
          </div>
        </motion.section>

        {/* Instruction Section - The What */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-primary/5 rounded-2xl p-5 border border-primary/20"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
              <Lightbulb className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground mb-2">
                What to do
              </h2>
              <p className="text-lg font-medium text-foreground leading-relaxed">
                {action.instruction}
              </p>
            </div>
          </div>
        </motion.section>
      </div>

      {/* Action Footer */}
      <motion.footer
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        transition={{ delay: 0.3, type: 'spring', damping: 25 }}
        className="p-4 bg-card border-t border-border safe-bottom"
      >
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={onDelegate}
            className="flex-1 btn-thumb"
          >
            Can't do / Delegate
          </Button>
          <Button
            variant="success"
            onClick={onComplete}
            className="flex-1 btn-thumb"
          >
            Mark as Done
          </Button>
        </div>
      </motion.footer>
    </motion.div>
  );
};

export default ActionDetail;

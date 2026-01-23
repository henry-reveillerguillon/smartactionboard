import { motion } from 'framer-motion';
import { Target } from 'lucide-react';

interface ProgressWidgetProps {
  completed: number;
  total: number;
}

const ProgressWidget = ({ completed, total }: ProgressWidgetProps) => {
  const percentage = Math.round((completed / total) * 100);
  const remaining = total - completed;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-2xl p-5 shadow-sm border border-border"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Target className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">Objectif du jour</h3>
          <p className="text-sm text-muted-foreground">
            {remaining === 0 
              ? "Objectif atteint. Bonne journée." 
              : `${remaining} action${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}`
            }
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-2xl font-bold text-foreground">{percentage}%</span>
          <span className="text-sm text-muted-foreground font-medium">
            {completed}/{total} terminées
          </span>
        </div>
        <div className="progress-container">
          <motion.div
            className="progress-bar"
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>
      </div>
    </motion.div>
  );
};

export default ProgressWidget;

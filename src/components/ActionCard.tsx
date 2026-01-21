import { motion } from 'framer-motion';
import { Package, User, TrendingUp, ChevronRight, CheckCircle2 } from 'lucide-react';
import { Action, ActionCategory } from '@/types/action';

interface ActionCardProps {
  action: Action;
  onClick: () => void;
  index: number;
}

const categoryConfig: Record<ActionCategory, { 
  icon: typeof Package; 
  className: string;
  pillClass: string;
}> = {
  STOCK: { 
    icon: Package, 
    className: 'smart-card-stock',
    pillClass: 'bg-category-stock/10 text-category-stock'
  },
  CLIENT: { 
    icon: User, 
    className: 'smart-card-client',
    pillClass: 'bg-category-client/10 text-category-client'
  },
  MERCH: { 
    icon: TrendingUp, 
    className: 'smart-card-merch',
    pillClass: 'bg-category-merch/10 text-category-merch'
  },
};

const ActionCard = ({ action, onClick, index }: ActionCardProps) => {
  const config = categoryConfig[action.category];
  const Icon = config.icon;
  const isDone = action.status === 'done';

  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      onClick={onClick}
      disabled={isDone}
      className={`smart-card ${config.className} w-full text-left p-4 ${isDone ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
          isDone ? 'bg-success/10' : config.pillClass.split(' ')[0]
        }`}>
          {isDone ? (
            <CheckCircle2 className="w-5 h-5 text-success" />
          ) : (
            <Icon className={`w-5 h-5 ${config.pillClass.split(' ')[1]}`} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`pill-category ${config.pillClass}`}>
              {action.category}
            </span>
            {action.tags?.map((tag) => (
              <span
                key={tag}
                className={tag === 'Urgent' ? 'pill-urgent' : 'pill-high-impact'}
              >
                {tag}
              </span>
            ))}
          </div>

          <h3 className={`font-semibold text-base text-foreground ${isDone ? 'line-through' : ''}`}>
            {action.title}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5 truncate">
            {action.subtitle}
          </p>
        </div>

        {!isDone && (
          <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0 mt-2" />
        )}
      </div>
    </motion.button>
  );
};

export default ActionCard;

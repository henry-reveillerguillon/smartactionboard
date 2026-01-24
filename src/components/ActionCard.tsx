import { motion } from 'framer-motion';
import { Package, User, TrendingUp, ChevronRight, CheckCircle2 } from 'lucide-react';
import { Action, ActionCategory } from '@/types/action';
import { Button } from '@/components/ui/button';

interface ActionCardProps {
  action: Action;
  onClick: () => void;
  index: number;
  sourceText?: string;
  onUndo?: () => void;
  onComplete?: () => void;
  onDelegate?: () => void;
  canDelegate?: boolean;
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

const ActionCard = ({
  action,
  onClick,
  index,
  sourceText,
  onUndo,
  onComplete,
  onDelegate,
  canDelegate = true,
}: ActionCardProps) => {
  const config = categoryConfig[action.category];
  const Icon = config.icon;
  const isDone = action.status === 'done';
  const showQuickActions = !isDone && (typeof onComplete === 'function' || (canDelegate && typeof onDelegate === 'function'));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      role={isDone ? undefined : 'button'}
      tabIndex={isDone ? -1 : 0}
      onClick={() => {
        if (isDone) return;
        onClick();
      }}
      onKeyDown={(e) => {
        if (isDone) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`smart-card ${config.className} w-full text-left p-4 ${isDone ? 'opacity-60' : ''}`}
    >
      {sourceText || onUndo ? (
        <div className="mb-2 flex items-center justify-between gap-3">
          {sourceText ? (
            <span className="text-xs text-muted-foreground">
              Source : <span className="font-medium text-foreground">{sourceText}</span>
            </span>
          ) : (
            <span />
          )}

          {isDone && onUndo ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onUndo();
              }}
            >
              Décocher
            </Button>
          ) : null}
        </div>
      ) : null}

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

      {showQuickActions ? (
        <div className="mt-3 flex flex-wrap gap-2 justify-end">
          {canDelegate && typeof onDelegate === 'function' ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onDelegate();
              }}
            >
              Déléguer
            </Button>
          ) : null}

          {typeof onComplete === 'function' ? (
            <Button
              type="button"
              variant="success"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onComplete();
              }}
            >
              Fait
            </Button>
          ) : null}
        </div>
      ) : null}
    </motion.div>
  );
};

export default ActionCard;

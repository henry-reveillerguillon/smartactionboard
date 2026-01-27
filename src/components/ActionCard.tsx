import { motion } from 'framer-motion';
import { Package, User, TrendingUp, ChevronRight, CheckCircle2, Users, AlertTriangle, Sparkles, Settings } from 'lucide-react';
import { Action, ActionCategory, ActionPriority, isDelegatedAction } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface ActionCardProps {
  action: Action;
  onClick: () => void;
  index: number;
  onUndo?: () => void;
  onComplete?: () => void;
  onDelegate?: () => void;
  canDelegate?: boolean;
}

const categoryConfig: Record<ActionCategory, { 
  icon: typeof Package; 
  label: string;
  className: string;
  pillClass: string;
}> = {
  STOCK: { 
    icon: Package, 
    label: 'Stock',
    className: 'smart-card-stock',
    pillClass: 'bg-category-stock/10 text-category-stock'
  },
  CLIENT: { 
    icon: User, 
    label: 'Client',
    className: 'smart-card-client',
    pillClass: 'bg-category-client/10 text-category-client'
  },
  MERCH: { 
    icon: TrendingUp,
    label: 'Ventes',
    className: 'smart-card-merch',
    pillClass: 'bg-category-merch/10 text-category-merch'
  },
};

const priorityConfig: Record<ActionPriority, {
  icon: typeof AlertTriangle;
  label: string;
  pillClass: string;
}> = {
  urgent: {
    icon: AlertTriangle,
    label: 'Urgence',
    pillClass: 'bg-priority-urgent/10 text-priority-urgent border-priority-urgent/30'
  },
  opportunity: {
    icon: Sparkles,
    label: 'Opportunité',
    pillClass: 'bg-priority-opportunity/10 text-priority-opportunity border-priority-opportunity/30'
  },
  operational: {
    icon: Settings,
    label: 'Opérationnel',
    pillClass: 'bg-priority-operational/10 text-priority-operational border-priority-operational/30'
  },
};

const ActionCard = ({
  action,
  onClick,
  index,
  onUndo,
  onComplete,
  onDelegate,
  canDelegate = true,
}: ActionCardProps) => {
  const config = categoryConfig[action.category];
  const Icon = config.icon;
  const isDone = action.status === 'done';
  const isDelegated = isDelegatedAction(action);
  const showQuickActions = !isDone && (typeof onComplete === 'function' || (canDelegate && typeof onDelegate === 'function'));
  
  const priority = action.priority ?? 'operational';
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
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
      className={`smart-card ${config.className} w-full text-left p-4 ${isDone ? 'opacity-50' : ''}`}
    >
      {/* Header row: priority + category + tags + delegated badge */}
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        {/* Priority marker */}
        <Badge variant="outline" className={`gap-1 text-xs font-medium ${priorityConf.pillClass}`}>
          <PriorityIcon className="w-3 h-3" />
          {priorityConf.label}
        </Badge>

        <span className={`pill-category ${config.pillClass}`}>
          {config.label}
        </span>

        {isDelegated && (
          <Badge variant="outline" className="gap-1 text-xs font-medium border-primary/30 text-primary bg-primary/5">
            <Users className="w-3 h-3" />
            Déléguée
          </Badge>
        )}

        {action.tags?.map((tag) => (
          <span
            key={tag}
            className={tag === 'Urgent' ? 'pill-urgent' : 'pill-high-impact'}
          >
            {tag}
          </span>
        ))}

        {isDone && onUndo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-6 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onUndo();
            }}
          >
            Annuler
          </Button>
        )}
      </div>

      {/* Main content */}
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
          <h3 className={`font-semibold text-base text-foreground leading-tight ${isDone ? 'line-through' : ''}`}>
            {action.title}
          </h3>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
            {action.subtitle}
          </p>

          {/* Revenue impact indicator */}
          {!isDone && action.revenue_impact && action.revenue_impact > 0 && (
            <p className="text-xs text-success font-medium mt-2">
              +{action.revenue_impact}€ potentiel
            </p>
          )}
        </div>

        {!isDone && (
          <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0 mt-1" />
        )}
      </div>

      {/* Quick actions */}
      {showQuickActions && (
        <div className="mt-3 pt-3 border-t border-border/50 flex gap-2 justify-end">
          {canDelegate && !isDelegated && typeof onDelegate === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onDelegate();
              }}
            >
              <Users className="w-3.5 h-3.5 mr-1.5" />
              Déléguer
            </Button>
          )}

          {typeof onComplete === 'function' && (
            <Button
              type="button"
              variant="success"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onComplete();
              }}
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              Fait
            </Button>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default ActionCard;

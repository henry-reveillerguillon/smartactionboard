import { motion } from 'framer-motion';
import { ChevronRight, CheckCircle2, Users, Clock, XCircle } from 'lucide-react';
import { Action, ActionPriority, isDelegatedAction, isTerminalStatus, actionStatusConfig } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { categoryConfig, priorityConfig, statusIcons, badgeSizeCard } from '@/lib/actionUIConfig';

interface ActionCardProps {
  action: Action;
  onClick: () => void;
  index: number;
  onUndo?: () => void;
  onComplete?: () => void;
  onDelegate?: () => void;
  onReject?: () => void;
  canDelegate?: boolean;
}

const ActionCard = ({
  action,
  onClick,
  index,
  onUndo,
  onComplete,
  onDelegate,
  onReject,
  canDelegate = true,
}: ActionCardProps) => {
  const config = categoryConfig[action.category];
  const CategoryIcon = config.icon;
  const isTerminal = isTerminalStatus(action.status);
  const isDone = action.status === 'done';
  const isDelegated = isDelegatedAction(action);
  const showQuickActions = !isTerminal && (typeof onComplete === 'function' || typeof onReject === 'function' || (canDelegate && typeof onDelegate === 'function'));

  const priority = (action.priority ?? 'operational') as ActionPriority;
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;
  const statusConf = actionStatusConfig[action.status];
  const StatusIcon = statusIcons[action.status];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
      role={isTerminal ? undefined : 'button'}
      tabIndex={isTerminal ? -1 : 0}
      onClick={() => onClick()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`smart-card ${config.cardClass} w-full text-left p-4 ${isTerminal ? 'opacity-50' : ''}`}
    >
      {/* Meta row: priority + category + status badges — identical to ActionDetail */}
      <div className="flex items-center gap-1.5 mb-3 flex-wrap">
        <Badge variant="outline" className={`${badgeSizeCard} ${priorityConf.pillClass}`}>
          <PriorityIcon className="w-3 h-3" />
          {priorityConf.label}
        </Badge>

        <Badge variant="secondary" className={`${badgeSizeCard} ${config.bgColor} ${config.color} border-0`}>
          <CategoryIcon className="w-3 h-3" />
          {config.label}
        </Badge>

        {action.status !== 'pending' && (
          <Badge className={`${badgeSizeCard} border-0 ${statusConf.bgColor} ${statusConf.color}`}>
            {StatusIcon && <StatusIcon className="w-3 h-3" />}
            {statusConf.label}
          </Badge>
        )}

        {isDelegated && action.status !== 'delegated' && (
          <Badge variant="outline" className={`${badgeSizeCard} border-primary/30 text-primary bg-primary/5`}>
            <Users className="w-3 h-3" />
            Déléguée
          </Badge>
        )}

        {isTerminal && onUndo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-5 text-[11px] px-2"
            onClick={(e) => {
              e.stopPropagation();
              onUndo();
            }}
          >
            Rouvrir
          </Button>
        )}
      </div>

      {/* Main content */}
      <div className="flex items-start gap-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
          isDone ? 'bg-success/10' : config.bgColor
        }`}>
          {isDone ? (
            <CheckCircle2 className="w-4.5 h-4.5 text-success" />
          ) : (
            <CategoryIcon className={`w-4.5 h-4.5 ${config.color}`} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className={`font-semibold text-sm text-foreground leading-tight ${isTerminal ? 'line-through' : ''}`}>
            {action.title}
          </h3>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
            {action.subtitle}
          </p>

          {/* Reject reason */}
          {action.status === 'rejected' && action.tags?.find(t => t.startsWith('Rejet:')) && (
            <p className="text-[11px] text-destructive mt-1.5">
              {action.tags.find(t => t.startsWith('Rejet:'))}
            </p>
          )}

          {/* Revenue impact + Time estimate */}
          {!isTerminal && (
            <div className="flex items-center gap-3 mt-1.5">
              {action.estimated_minutes && action.estimated_minutes > 0 && (
                <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  ~{action.estimated_minutes} min
                </p>
              )}
              {action.revenue_impact && action.revenue_impact > 0 && (
                <p className="text-xs text-success font-medium">
                  +{action.revenue_impact}€ potentiel
                </p>
              )}
            </div>
          )}
        </div>

        {!isTerminal && (
          <ChevronRight className="w-4 h-4 text-muted-foreground/50 shrink-0 mt-1" />
        )}
      </div>

      {/* Quick actions */}
      {showQuickActions && (
        <div className="mt-3 pt-3 border-t border-border/50 flex gap-2">
          {typeof onReject === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="default"
              className="flex-1 text-sm text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={(e) => {
                e.stopPropagation();
                onReject();
              }}
            >
              <XCircle className="w-4 h-4 mr-2" />
              Rejeter
            </Button>
          )}
          {canDelegate && !isDelegated && typeof onDelegate === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="default"
              className="flex-1 text-sm"
              onClick={(e) => {
                e.stopPropagation();
                onDelegate();
              }}
            >
              <Users className="w-4 h-4 mr-2" />
              Déléguer
            </Button>
          )}

          {typeof onComplete === 'function' && (
            <Button
              type="button"
              variant="success"
              size="default"
              className="flex-1 text-sm"
              onClick={(e) => {
                e.stopPropagation();
                onComplete();
              }}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Fait
            </Button>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default ActionCard;

import {
  TrendingUp, Lightbulb, Database, Users,
  Clock, XCircle, Timer, X, Ban,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Action, ActionStatus, ActionPriority, getDataSourceLabel, isDelegatedAction, isTerminalStatus, actionStatusConfig } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ActionStatusSelector } from '@/components/ActionStatusSelector';
import { Separator } from '@/components/ui/separator';
import { categoryConfig, priorityConfig, statusIcons, badgeSizeDetail } from '@/lib/actionUIConfig';

interface ActionDetailInlineProps {
  action: Action | null;
  onClose: () => void;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
}

const ActionDetailInline = ({
  action,
  onClose,
  onStatusChange,
  canDelegate = true,
  isManager = false,
  loading = false,
}: ActionDetailInlineProps) => {
  if (!action) return null;

  const config = categoryConfig[action.category];
  const CategoryIcon = config.icon;
  const isDelegated = isDelegatedAction(action);
  const dataSource = getDataSourceLabel(action);
  const isTerminal = isTerminalStatus(action.status);
  const statusConf = actionStatusConfig[action.status];
  const StatusIcon = statusIcons[action.status];

  const priority = (action.priority ?? 'normal') as ActionPriority;
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;

  const rejectReason = action.tags?.find((t) => t.startsWith('Rejet:'));
  const impossibleReason = action.tags?.find((t) => t.startsWith('Impossible:'));

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={action.id}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 12 }}
        transition={{ duration: 0.2 }}
        className="rounded-2xl border border-border bg-card flex flex-col h-fit max-h-[calc(100vh-180px)] sticky top-24 overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={`${badgeSizeDetail} ${priorityConf.pillClass}`}>
                <PriorityIcon className="w-3.5 h-3.5" />
                {priorityConf.label}
              </Badge>
              <Badge variant="secondary" className={`${badgeSizeDetail} ${config.bgColor} ${config.color} border-0`}>
                <CategoryIcon className="w-3.5 h-3.5" />
                {config.label}
              </Badge>
              <Badge className={`${badgeSizeDetail} border-0 ${statusConf.bgColor} ${statusConf.color}`}>
                {StatusIcon && <StatusIcon className="w-3.5 h-3.5" />}
                {statusConf.label}
              </Badge>
              {isDelegated && action.status !== 'delegated' && (
                <Badge variant="outline" className={`${badgeSizeDetail} border-primary/30 text-primary bg-primary/5`}>
                  <Users className="w-3.5 h-3.5" />
                  Déléguée
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="shrink-0 -mt-1 -mr-2 h-8 w-8" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <h3 className="text-lg font-bold leading-tight text-foreground">{action.title}</h3>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{action.subtitle}</p>
        </div>

        <Separator />

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 gap-3">
            {action.estimated_minutes && action.estimated_minutes > 0 && (
              <section className="flex-1 flex items-center gap-3 bg-muted/50 rounded-xl p-3 border border-border">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Timer className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-[11px] text-muted-foreground font-medium">Durée estimée</p>
                  <p className="text-lg font-bold text-foreground">~{action.estimated_minutes} min</p>
                </div>
              </section>
            )}
            {action.revenue_impact && action.revenue_impact > 0 && (
              <section className="flex-1 flex items-center gap-3 bg-success/5 rounded-xl p-3 border border-success/20">
                <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-success" />
                </div>
                <div className="flex-1">
                  <p className="text-[11px] text-muted-foreground font-medium">Impact estimé</p>
                  <p className="text-lg font-bold text-success">+{action.revenue_impact}€</p>
                </div>
              </section>
            )}
          </div>

          <section className="bg-card rounded-xl p-3 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-3.5 h-3.5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-foreground mb-1">Pourquoi ?</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{action.reason}</p>
              </div>
            </div>
          </section>

          <section className="bg-primary/5 rounded-xl p-3 border border-primary/20">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-3.5 h-3.5 text-primary-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-foreground mb-1">Que faire ?</h4>
                <p className="text-sm font-medium text-foreground leading-relaxed">{action.instruction}</p>
              </div>
            </div>
          </section>

          <section className="flex items-center gap-3 bg-muted/50 rounded-xl px-3 py-2.5 border border-border">
            <Database className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground">Source :</span>
            <span className="text-xs font-medium text-foreground">{dataSource}</span>
          </section>

          {rejectReason && (
            <section className="flex items-start gap-3 bg-destructive/5 rounded-xl p-3 border border-destructive/20">
              <XCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-destructive mb-0.5">Motif du rejet</p>
                <p className="text-sm text-muted-foreground">{rejectReason.replace('Rejet: ', '')}</p>
              </div>
            </section>
          )}

          {impossibleReason && (
            <section className="flex items-start gap-3 bg-warning/5 rounded-xl p-3 border border-warning/20">
              <Ban className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-warning mb-0.5">Motif d'impossibilité</p>
                <p className="text-sm text-muted-foreground">{impossibleReason.replace('Impossible: ', '')}</p>
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border space-y-2">
          {!isTerminal && (
            <ActionStatusSelector
              currentStatus={action.status}
              onStatusChange={onStatusChange}
              canDelegate={canDelegate && !isDelegated}
              isManager={isManager}
              loading={loading}
            />
          )}
          {isTerminal && (
            <Button variant="outline" size="sm" className="w-full" onClick={() => onStatusChange('pending')}>
              <Clock className="w-4 h-4 mr-2" />
              Rouvrir cette action
            </Button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default ActionDetailInline;
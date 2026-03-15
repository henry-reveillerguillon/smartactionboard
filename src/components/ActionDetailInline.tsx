import {
  TrendingUp, Lightbulb, Users,
  Clock, XCircle, Timer, X, ArrowUpDown,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Action, ActionStatus, ActionPriority, isDelegatedAction, isTerminalStatus, actionStatusConfig } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ActionStatusSelector } from '@/components/ActionStatusSelector';
import { Separator } from '@/components/ui/separator';
import { categoryConfig, priorityConfig, statusIcons, badgeSizeDetail } from '@/lib/actionUIConfig';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';

interface ActionDetailInlineProps {
  action: Action | null;
  onClose: () => void;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  onPostpone?: () => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
}

const ActionDetailInline = ({
  action,
  onClose,
  onStatusChange,
  onPostpone,
  canDelegate = true,
  isManager = false,
  loading = false,
}: ActionDetailInlineProps) => {
  if (!action) return null;

  const config = categoryConfig[action.category];
  const { flags } = useFeatureFlags();
  const CategoryIcon = config.icon;
  const isDelegated = isDelegatedAction(action);
  
  const isTerminal = isTerminalStatus(action.status);
  const statusConf = actionStatusConfig[action.status];
  const StatusIcon = statusIcons[action.status];

  const priority = (action.priority ?? 'normal') as ActionPriority;
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;

  const rejectReason = action.tags?.find((t) => t.startsWith('Rejet:'));

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={action.id}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 12 }}
        transition={{ duration: 0.2 }}
        className="rounded-2xl border border-border flex flex-col h-fit max-h-[calc(100vh-180px)] sticky top-24 overflow-hidden bg-card"
      >
        {/* Priority accent bar */}
        {!isTerminal && (
          <div
            className="h-1 w-full"
            style={{ backgroundColor: `hsl(var(--priority-${priority}))` }}
          />
        )}

        {/* Header */}
        <div className="px-5 pt-4 pb-3">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="outline" className={`${badgeSizeDetail} rounded-full ${priorityConf.pillClass}`}>
                <PriorityIcon className="w-3.5 h-3.5" />
                {priorityConf.label}
              </Badge>
              {isDelegated && action.status !== 'delegated' && (
                <Badge variant="outline" className={`${badgeSizeDetail} rounded-full border-primary/30 text-primary bg-primary/5`}>
                  <Users className="w-3.5 h-3.5" />
                  Déléguée
                </Badge>
              )}
              {isTerminal && (
                <Badge variant="outline" className={`${badgeSizeDetail} rounded-full ${
                  action.status === 'done'
                    ? 'border-success/30 text-success bg-success/5'
                    : 'border-destructive/30 text-destructive bg-destructive/5'
                }`}>
                  <StatusIcon className="w-3.5 h-3.5" />
                  {statusConf.label}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="shrink-0 -mt-1 -mr-2 h-8 w-8 rounded-full" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <h3 className={`text-lg font-bold leading-tight text-foreground ${isTerminal ? 'line-through decoration-muted-foreground/40' : ''}`}>{action.title}</h3>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{action.subtitle}</p>
        </div>

        <Separator />

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 gap-3">
            {flags.feature_time_estimate && action.estimated_minutes && action.estimated_minutes > 0 && (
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
            {flags.feature_progression && action.revenue_impact && action.revenue_impact > 0 && (
              <section className="flex-1 flex items-center gap-3 bg-muted/50 rounded-xl p-3 border border-border">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-[11px] text-muted-foreground font-medium">Impact estimé</p>
                  <p className="text-lg font-bold text-primary">+{action.revenue_impact}€</p>
                </div>
              </section>
            )}
          </div>

          {/* YoY comparison */}
          {flags.feature_progression && action.yoy_comparison && (
            <section className="flex items-center gap-3 bg-accent/30 rounded-xl p-3 border border-accent">
              <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center shrink-0">
                <ArrowUpDown className="w-4 h-4 text-accent-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium">Comparaison N-1</p>
                <p className="text-sm font-semibold text-foreground">{action.yoy_comparison}</p>
              </div>
            </section>
          )}

          <section className="bg-card rounded-xl p-3 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-foreground mb-1">Pourquoi ?</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{action.reason}</p>
              </div>
            </div>
          </section>

          <section className="bg-card rounded-xl p-3 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-foreground mb-1">Que faire ?</h4>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{action.instruction}</p>
              </div>
            </div>
          </section>

          {/* Data source */}
          <section className="flex items-center gap-3 rounded-xl px-3 py-2.5 bg-muted/50 border border-border">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
              <CategoryIcon className="w-4 h-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Source de données</p>
              <p className="text-sm font-semibold text-foreground">{config.label}</p>
            </div>
          </section>


          {rejectReason && (
            <section className="flex items-start gap-3 bg-destructive/5 rounded-xl p-3 border border-destructive/20">
              <XCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-destructive mb-0.5">Motif</p>
                <p className="text-sm text-muted-foreground">{rejectReason.replace('Rejet: ', '')}</p>
              </div>
            </section>
          )}

        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border/40 space-y-2">
          {!isTerminal && (
            <ActionStatusSelector
              currentStatus={action.status}
              onStatusChange={onStatusChange}
              onPostpone={onPostpone}
              canDelegate={canDelegate && !isDelegated}
              isManager={isManager}
              loading={loading}
            />
          )}
          {isTerminal && (
            <Button variant="outline" size="default" className="w-full rounded-xl" onClick={() => onStatusChange('pending')}>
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
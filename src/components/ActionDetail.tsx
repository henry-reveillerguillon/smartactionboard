import {
  TrendingUp, Lightbulb, Users,
  Clock, XCircle, Timer, ArrowUpDown,
} from 'lucide-react';
import { Action, ActionStatus, ActionPriority, isDelegatedAction, isTerminalStatus } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ActionStatusSelector } from '@/components/ActionStatusSelector';
import { Separator } from '@/components/ui/separator';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer';
import { categoryConfig, priorityConfig, badgeSizeDetail } from '@/lib/actionUIConfig';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';

interface ActionDetailProps {
  action: Action;
  open: boolean;
  onBack: () => void;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  onPostpone?: () => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
  readOnly?: boolean;
}

const ActionDetail = ({
  action,
  open,
  onBack,
  onStatusChange,
  onPostpone,
  canDelegate = true,
  isManager = false,
  loading = false,
  readOnly = false,
}: ActionDetailProps) => {
  const config = categoryConfig[action.category];
  const { flags } = useFeatureFlags();
  const CategoryIcon = config.icon;
  const isDelegated = isDelegatedAction(action);
  
  const isTerminal = isTerminalStatus(action.status);

  const priority = (action.priority ?? 'normal') as ActionPriority;
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;

  const rejectReason = action.tags?.find((t) => t.startsWith('Rejet:'));

  return (
    <Drawer open={open} onOpenChange={(isOpen) => !isOpen && onBack()}>
      <DrawerContent className="max-h-[85vh] flex flex-col">
        {/* Header */}
        <DrawerHeader className="px-5 pt-2 pb-4 text-left">
          {/* Meta row: priority + category + status */}
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <Badge variant="outline" className={`${badgeSizeDetail} ${priorityConf.pillClass}`}>
              <PriorityIcon className="w-3.5 h-3.5" />
              {priorityConf.label}
            </Badge>





            {isDelegated && action.status !== 'delegated' && (
              <Badge variant="outline" className={`${badgeSizeDetail} border-primary/30 text-primary bg-primary/5`}>
                <Users className="w-3.5 h-3.5" />
                Déléguée
              </Badge>
            )}
          </div>

          <DrawerTitle className="text-lg font-bold leading-tight">
            {action.title}
          </DrawerTitle>
          <DrawerDescription className="text-sm mt-1 leading-relaxed">
            {action.subtitle}
          </DrawerDescription>
        </DrawerHeader>

        <Separator />

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto px-5 py-4 space-y-3">
          {/* Time estimate + Revenue impact */}
          <div className="flex gap-3">
            {flags.feature_time_estimate && action.estimated_minutes && action.estimated_minutes > 0 && (
              <section className="flex-1 flex items-center gap-3 bg-muted/50 rounded-xl p-4 border border-border">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Timer className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground font-medium">Durée estimée</p>
                  <p className="text-xl font-bold text-foreground">~{action.estimated_minutes} min</p>
                </div>
              </section>
            )}

            {flags.feature_progression && action.revenue_impact && action.revenue_impact > 0 && (
              <section className="flex-1 flex items-center gap-3 bg-muted/50 rounded-xl p-4 border border-border">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground font-medium">Impact estimé</p>
                  <p className="text-xl font-bold text-primary">+{action.revenue_impact}€</p>
                </div>
              </section>
            )}
          </div>

          {/* YoY comparison */}
          {flags.feature_progression && action.yoy_comparison && (
            <section className="flex items-center gap-3 bg-accent/30 rounded-xl p-4 border border-accent">
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shrink-0">
                <ArrowUpDown className="w-5 h-5 text-accent-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground font-medium">Comparaison N-1</p>
                <p className="text-sm font-semibold text-foreground">{action.yoy_comparison}</p>
              </div>
            </section>
          )}

          {/* Context / Reason */}
          <section className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground mb-1">Pourquoi ?</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {action.reason}
                </p>
              </div>
            </div>
          </section>

          {/* Instruction */}
          <section className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground mb-1">Que faire ?</h3>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                  {action.instruction}
                </p>
              </div>
            </div>
          </section>

          {/* Data source */}
          <section className="flex items-center gap-3 rounded-xl px-4 py-3 border bg-muted/50 border-border">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
              <CategoryIcon className="w-4 h-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Source de données</p>
              <p className="text-sm font-semibold text-foreground">{config.label}</p>
            </div>
          </section>


          {rejectReason && (
            <section className="flex items-start gap-3 bg-destructive/5 rounded-xl p-4 border border-destructive/20">
              <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-destructive mb-0.5">Motif</p>
                <p className="text-sm text-muted-foreground">{rejectReason.replace('Rejet: ', '')}</p>
              </div>
            </section>
          )}

        </div>

        {/* Footer actions */}
        {!readOnly && (
          <footer className="px-5 py-4 bg-card border-t border-border space-y-3 safe-bottom">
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
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onStatusChange('pending')}
              >
                <Clock className="w-4 h-4 mr-2" />
                Rouvrir cette action
              </Button>
            )}
          </footer>
        )}
      </DrawerContent>
    </Drawer>
  );
};

export default ActionDetail;
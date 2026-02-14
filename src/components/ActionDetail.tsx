import {
  TrendingUp, Lightbulb, Database, Users,
  Clock, XCircle, Timer, Ban,
} from 'lucide-react';
import { Action, ActionStatus, ActionPriority, getDataSourceLabel, isDelegatedAction, isTerminalStatus, actionStatusConfig } from '@/types/action';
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
import { categoryConfig, priorityConfig, statusIcons, badgeSizeDetail } from '@/lib/actionUIConfig';

interface ActionDetailProps {
  action: Action;
  open: boolean;
  onBack: () => void;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
}

const ActionDetail = ({
  action,
  open,
  onBack,
  onStatusChange,
  canDelegate = true,
  isManager = false,
  loading = false,
}: ActionDetailProps) => {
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
            {action.estimated_minutes && action.estimated_minutes > 0 && (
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

            {action.revenue_impact && action.revenue_impact > 0 && (
              <section className="flex-1 flex items-center gap-3 bg-success/5 rounded-xl p-4 border border-success/20">
                <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5 text-success" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground font-medium">Impact estimé</p>
                  <p className="text-xl font-bold text-success">+{action.revenue_impact}€</p>
                </div>
              </section>
            )}
          </div>

          {/* Context / Reason */}
          <section className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4 text-primary" />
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
          <section className="bg-primary/5 rounded-xl p-4 border border-primary/20">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4 text-primary-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground mb-1">Que faire ?</h3>
                <p className="text-sm font-medium text-foreground leading-relaxed">
                  {action.instruction}
                </p>
              </div>
            </div>
          </section>

          {/* Data source */}
          <section className="flex items-center gap-3 bg-muted/50 rounded-xl px-4 py-3 border border-border">
            <Database className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground">Source :</span>
            <span className="text-xs font-medium text-foreground">{dataSource}</span>
          </section>

          {rejectReason && (
            <section className="flex items-start gap-3 bg-destructive/5 rounded-xl p-4 border border-destructive/20">
              <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-destructive mb-0.5">Motif du rejet</p>
                <p className="text-sm text-muted-foreground">{rejectReason.replace('Rejet: ', '')}</p>
              </div>
            </section>
          )}

          {impossibleReason && (
            <section className="flex items-start gap-3 bg-warning/5 rounded-xl p-4 border border-warning/20">
              <Ban className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-warning mb-0.5">Motif d'impossibilité</p>
                <p className="text-sm text-muted-foreground">{impossibleReason.replace('Impossible: ', '')}</p>
              </div>
            </section>
          )}
        </div>

        {/* Footer actions */}
        <footer className="px-5 py-4 bg-card border-t border-border space-y-3 safe-bottom">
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
      </DrawerContent>
    </Drawer>
  );
};

export default ActionDetail;
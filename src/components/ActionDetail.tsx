import {
  Package, User, TrendingUp, Lightbulb, Database, Users,
  CheckCircle2, Zap, Clock, XCircle, AlertTriangle, Sparkles, Settings,
} from 'lucide-react';
import { Action, ActionCategory, ActionStatus, ActionPriority, getDataSourceLabel, isDelegatedAction, isTerminalStatus, actionStatusConfig } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ActionStatusSelector } from '@/components/ActionStatusSelector';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

interface ActionDetailProps {
  action: Action;
  open: boolean;
  onBack: () => void;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
}

const categoryConfig: Record<ActionCategory, {
  icon: typeof Package;
  label: string;
  color: string;
  bgColor: string;
}> = {
  STOCK: {
    icon: Package,
    label: 'Stock',
    color: 'text-category-stock',
    bgColor: 'bg-category-stock/10',
  },
  CLIENT: {
    icon: User,
    label: 'Client',
    color: 'text-category-client',
    bgColor: 'bg-category-client/10',
  },
  MERCH: {
    icon: TrendingUp,
    label: 'Ventes',
    color: 'text-category-merch',
    bgColor: 'bg-category-merch/10',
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
    pillClass: 'bg-priority-urgent/10 text-priority-urgent border-priority-urgent/30',
  },
  opportunity: {
    icon: Sparkles,
    label: 'Opportunité',
    pillClass: 'bg-priority-opportunity/10 text-priority-opportunity border-priority-opportunity/30',
  },
  operational: {
    icon: Settings,
    label: 'Opérationnel',
    pillClass: 'bg-priority-operational/10 text-priority-operational border-priority-operational/30',
  },
};

const statusIcons: Partial<Record<ActionStatus, typeof CheckCircle2>> = {
  done: CheckCircle2,
  in_progress: Clock,
  delegated: Users,
  rejected: XCircle,
};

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

  const priority = action.priority ?? 'operational';
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;

  const rejectReason = action.tags?.find((t) => t.startsWith('Rejet:'));

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onBack()}>
      <SheetContent side="bottom" className="h-[85vh] flex flex-col p-0 rounded-t-2xl">
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-border" />
        </div>

        {/* Header */}
        <SheetHeader className="px-5 pt-2 pb-4 text-left">
          {/* Meta row: priority + category + status */}
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <Badge variant="outline" className={`gap-1 text-xs font-medium ${priorityConf.pillClass}`}>
              <PriorityIcon className="w-3 h-3" />
              {priorityConf.label}
            </Badge>

            <Badge variant="secondary" className={`gap-1 text-xs font-medium ${config.bgColor} ${config.color} border-0`}>
              <CategoryIcon className="w-3 h-3" />
              {config.label}
            </Badge>

            <Badge className={`gap-1 text-xs font-medium border-0 ${statusConf.bgColor} ${statusConf.color}`}>
              {StatusIcon && <StatusIcon className="w-3 h-3" />}
              {statusConf.label}
            </Badge>

            {isDelegated && action.status !== 'delegated' && (
              <Badge variant="outline" className="gap-1 text-xs font-medium border-primary/30 text-primary bg-primary/5">
                <Users className="w-3 h-3" />
                Déléguée
              </Badge>
            )}
          </div>

          <SheetTitle className="text-lg font-bold leading-tight">
            {action.title}
          </SheetTitle>
          <SheetDescription className="text-sm mt-1 leading-relaxed">
            {action.subtitle}
          </SheetDescription>
        </SheetHeader>

        <Separator />

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto px-5 py-4 space-y-3">
          {/* Revenue impact - prominent when present */}
          {action.revenue_impact && action.revenue_impact > 0 && (
            <section className="flex items-center gap-3 bg-success/5 rounded-xl p-4 border border-success/20">
              <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-success" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground font-medium">Impact estimé</p>
                <p className="text-xl font-bold text-success">+{action.revenue_impact}€</p>
              </div>
            </section>
          )}

          {/* Context / Reason */}
          <section className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Zap className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground mb-1">Pourquoi ?</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {action.reason}
                </p>
              </div>
            </div>
          </section>

          {/* Instruction / What to do */}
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

          {/* Reject reason if present */}
          {rejectReason && (
            <section className="flex items-start gap-3 bg-destructive/5 rounded-xl p-4 border border-destructive/20">
              <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-destructive mb-0.5">Motif du rejet</p>
                <p className="text-sm text-muted-foreground">{rejectReason.replace('Rejet: ', '')}</p>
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
      </SheetContent>
    </Sheet>
  );
};

export default ActionDetail;

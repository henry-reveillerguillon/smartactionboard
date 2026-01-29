import { Package, User, TrendingUp, Lightbulb, Database, Users, CheckCircle2, Zap, Clock, XCircle } from 'lucide-react';
import { Action, ActionCategory, ActionStatus, getDataSourceLabel, isDelegatedAction, isTerminalStatus, actionStatusConfig } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ActionStatusSelector } from '@/components/ActionStatusSelector';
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
}> = {
  STOCK: { 
    icon: Package, 
    label: 'Alerte stock',
    color: 'text-category-stock',
  },
  CLIENT: { 
    icon: User, 
    label: 'Priorité client',
    color: 'text-category-client',
  },
  MERCH: { 
    icon: TrendingUp, 
    label: 'Merchandising',
    color: 'text-category-merch',
  },
};

const ActionDetail = ({ action, open, onBack, onStatusChange, canDelegate = true, isManager = false, loading = false }: ActionDetailProps) => {
  const config = categoryConfig[action.category];
  const CategoryIcon = config.icon;
  const isDelegated = isDelegatedAction(action);
  const dataSource = getDataSourceLabel(action);
  const isTerminal = isTerminalStatus(action.status);
  const statusConf = actionStatusConfig[action.status];

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onBack()}>
      <SheetContent side="bottom" className="h-[85vh] flex flex-col p-0">
        {/* Header */}
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border text-left">
          <div className="flex items-start gap-3">
            <div className={`w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0`}>
              <CategoryIcon className={`w-6 h-6 ${config.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              {/* Category + Delegated badge row */}
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-xs font-medium text-muted-foreground">
                  {config.label}
                </span>
                {isDelegated && (
                  <Badge variant="outline" className="gap-1 text-xs font-medium border-primary/30 text-primary bg-primary/5">
                    <Users className="w-3 h-3" />
                    Déléguée
                  </Badge>
                )}
                {action.tags?.map((tag) => (
                  <Badge 
                    key={tag} 
                    variant={tag === 'Urgent' ? 'destructive' : 'secondary'}
                    className="text-xs"
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
              <SheetTitle className="text-xl font-bold leading-tight">{action.title}</SheetTitle>
            </div>
          </div>
          <SheetDescription className="text-sm mt-2">{action.subtitle}</SheetDescription>
        </SheetHeader>

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto px-6 py-5 space-y-4">
          {/* Data source card */}
          <section className="bg-muted/50 rounded-xl p-4 border border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-background flex items-center justify-center shrink-0 border border-border">
                <Database className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Source des données</p>
                <p className="text-sm font-medium text-foreground">{dataSource}</p>
              </div>
            </div>
          </section>

          {/* Context / Reason */}
          <section className="bg-card rounded-xl p-5 border border-border">
            <h3 className="font-semibold text-foreground mb-2 flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              Pourquoi cette action ?
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              {action.reason}
            </p>
          </section>

          {/* Instruction / What to do */}
          <section className="bg-primary/5 rounded-xl p-5 border border-primary/20">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground mb-2">À faire</h3>
                <p className="text-base font-medium text-foreground leading-relaxed">
                  {action.instruction}
                </p>
              </div>
            </div>
          </section>

          {/* Revenue impact */}
          {action.revenue_impact && action.revenue_impact > 0 && (
            <section className="bg-success/5 rounded-xl p-4 border border-success/20">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-success" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Impact estimé</p>
                  <p className="text-lg font-bold text-success">+{action.revenue_impact}€</p>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Footer actions */}
        <footer className="p-6 bg-card border-t border-border space-y-4">
          {/* Current status badge */}
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs text-muted-foreground">Statut actuel :</span>
            <Badge className={`${statusConf.bgColor} ${statusConf.color} border-0`}>
              {action.status === 'done' && <CheckCircle2 className="w-3 h-3 mr-1" />}
              {action.status === 'in_progress' && <Clock className="w-3 h-3 mr-1" />}
              {action.status === 'delegated' && <Users className="w-3 h-3 mr-1" />}
              {action.status === 'rejected' && <XCircle className="w-3 h-3 mr-1" />}
              {statusConf.label}
            </Badge>
          </div>

          {/* Status selector for actionable items */}
          {!isTerminal && (
            <ActionStatusSelector
              currentStatus={action.status}
              onStatusChange={onStatusChange}
              canDelegate={canDelegate && !isDelegated}
              isManager={isManager}
              loading={loading}
            />
          )}

          {/* Allow undo for terminal statuses */}
          {isTerminal && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => onStatusChange('pending')}
            >
              Rouvrir cette action
            </Button>
          )}
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default ActionDetail;

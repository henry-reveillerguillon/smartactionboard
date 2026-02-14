import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, CheckCircle2, Users, Clock, XCircle, Ban } from 'lucide-react';
import { Action, ActionPriority, isDelegatedAction, isTerminalStatus, actionStatusConfig, impossibleReasons } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { categoryConfig, priorityConfig, statusIcons, badgeSizeCard } from '@/lib/actionUIConfig';

interface ActionCardProps {
  action: Action;
  onClick: () => void;
  index: number;
  isSelected?: boolean;
  onUndo?: () => void;
  onComplete?: () => void;
  onDelegate?: () => void;
  onReject?: (reason: string) => void;
  onImpossible?: (reason: string) => void;
  canDelegate?: boolean;
  showTimeEstimate?: boolean;
  showBusinessImpact?: boolean;
}

const ActionCard = ({
  action,
  onClick,
  index,
  isSelected = false,
  onUndo,
  onComplete,
  onDelegate,
  onReject,
  onImpossible,
  canDelegate = true,
  showTimeEstimate = true,
  showBusinessImpact = true,
}: ActionCardProps) => {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [impossibleOpen, setImpossibleOpen] = useState(false);
  const [selectedImpossibleReason, setSelectedImpossibleReason] = useState<string | null>(null);
  const [impossibleComment, setImpossibleComment] = useState('');

  const config = categoryConfig[action.category];
  const CategoryIcon = config.icon;
  const isTerminal = isTerminalStatus(action.status);
  const isDone = action.status === 'done';
  const isDelegated = isDelegatedAction(action);
  const showQuickActions = !isTerminal && (typeof onComplete === 'function' || typeof onReject === 'function' || typeof onImpossible === 'function' || (canDelegate && typeof onDelegate === 'function'));

  const priority = (action.priority ?? 'normal') as ActionPriority;
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;
  const statusConf = actionStatusConfig[action.status];
  const StatusIcon = statusIcons[action.status];

  const handleRejectConfirm = () => {
    if (!rejectReason.trim()) return;
    onReject?.(rejectReason.trim());
    setRejectOpen(false);
    setRejectReason('');
  };

  const handleImpossibleConfirm = () => {
    const feedback = [selectedImpossibleReason, impossibleComment.trim()]
      .filter(Boolean)
      .join(' — ');
    onImpossible?.(feedback || 'Non spécifié');
    setImpossibleOpen(false);
    setSelectedImpossibleReason(null);
    setImpossibleComment('');
  };

  return (
    <>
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
        className={`smart-card ${config.cardClass} w-full text-left p-4 transition-all duration-300 ${isTerminal ? 'opacity-50' : ''} ${isSelected ? 'ring-2 ring-primary/50 shadow-md shadow-primary/10 bg-primary/[0.03]' : ''}`}
      >
        {/* Meta row */}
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
            <h3 className={`font-semibold text-base text-foreground leading-tight ${isTerminal ? 'line-through' : ''}`}>
              {action.title}
            </h3>
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
              {action.subtitle}
            </p>

            {action.status === 'rejected' && action.tags?.find(t => t.startsWith('Rejet:')) && (
              <p className="text-[11px] text-destructive mt-1.5">
                {action.tags.find(t => t.startsWith('Rejet:'))}
              </p>
            )}
            {action.status === 'impossible' && action.tags?.find(t => t.startsWith('Impossible:')) && (
              <p className="text-[11px] text-warning mt-1.5">
                {action.tags.find(t => t.startsWith('Impossible:'))}
              </p>
            )}

            {!isTerminal && (showTimeEstimate || showBusinessImpact) && (
              <div className="flex items-center gap-3 mt-1.5">
                {showTimeEstimate && action.estimated_minutes && action.estimated_minutes > 0 && (
                  <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    ~{action.estimated_minutes} min
                  </p>
                )}
                {showBusinessImpact && action.revenue_impact && action.revenue_impact > 0 && (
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
                  setRejectOpen(true);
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
            {typeof onImpossible === 'function' && (
              <Button
                type="button"
                variant="outline"
                size="default"
                className="flex-1 text-sm text-warning border-warning/30 hover:bg-warning/10"
                onClick={(e) => {
                  e.stopPropagation();
                  setImpossibleOpen(true);
                }}
              >
                <Ban className="w-4 h-4 mr-2" />
                Impossible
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

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-destructive" />
              Rejeter cette action
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {action.title}
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Textarea
              placeholder="Motif du rejet (obligatoire)…"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="min-h-[80px] resize-none"
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim()}
              onClick={handleRejectConfirm}
            >
              Confirmer le rejet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Impossible dialog */}
      <Dialog open={impossibleOpen} onOpenChange={setImpossibleOpen}>
        <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="w-5 h-5 text-warning" />
              Marquer comme impossible
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {action.title}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex flex-wrap gap-2">
              {impossibleReasons.map((reason) => (
                <Badge
                  key={reason}
                  variant="outline"
                  className={`cursor-pointer transition-colors px-3 py-1.5 text-xs ${
                    selectedImpossibleReason === reason
                      ? 'bg-warning/15 text-warning border-warning/50'
                      : 'hover:bg-muted'
                  }`}
                  onClick={() =>
                    setSelectedImpossibleReason(
                      selectedImpossibleReason === reason ? null : reason
                    )
                  }
                >
                  {reason}
                </Badge>
              ))}
            </div>
            <Textarea
              placeholder="Commentaire (optionnel)…"
              value={impossibleComment}
              onChange={(e) => setImpossibleComment(e.target.value)}
              className="min-h-[60px] resize-none"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => {
              setImpossibleOpen(false);
              setSelectedImpossibleReason(null);
              setImpossibleComment('');
            }}>
              Annuler
            </Button>
            <Button
              variant="outline"
              className="border-warning/40 text-warning hover:bg-warning/10"
              onClick={handleImpossibleConfirm}
            >
              <Ban className="w-4 h-4 mr-2" />
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ActionCard;

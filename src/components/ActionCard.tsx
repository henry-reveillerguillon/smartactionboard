import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, CheckCircle2, Users, Clock, XCircle } from 'lucide-react';
import { Action, ActionPriority, isDelegatedAction, isTerminalStatus, actionStatusConfig, rejectReasons } from '@/types/action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { categoryConfig, priorityConfig, statusIcons, badgeSizeCard } from '@/lib/actionUIConfig';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { MessageSquare } from 'lucide-react';

interface ActionCardProps {
  action: Action;
  onClick: () => void;
  index: number;
  isSelected?: boolean;
  onUndo?: () => void;
  onComplete?: () => void;
  onDelegate?: () => void;
  onReject?: (reason: string) => void;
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
  canDelegate = true,
  showTimeEstimate = true,
  showBusinessImpact = true,
}: ActionCardProps) => {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [selectedRejectReason, setSelectedRejectReason] = useState<string | null>(null);
  const [rejectComment, setRejectComment] = useState('');
  const { flags } = useFeatureFlags();

  const effectiveShowTime = showTimeEstimate && flags.feature_time_estimate;
  const effectiveShowImpact = showBusinessImpact && flags.feature_business_impact;

  const config = categoryConfig[action.category];
  const CategoryIcon = config.icon;
  const isTerminal = isTerminalStatus(action.status);
  const isDone = action.status === 'done';
  const isDelegated = isDelegatedAction(action);
  const showQuickActions = !isTerminal && (typeof onComplete === 'function' || typeof onReject === 'function' || (canDelegate && typeof onDelegate === 'function'));

  const priority = (action.priority ?? 'normal') as ActionPriority;
  const priorityConf = priorityConfig[priority];
  const PriorityIcon = priorityConf.icon;
  const statusConf = actionStatusConfig[action.status];
  const StatusIcon = statusIcons[action.status];
  const priorityCardClass = `smart-card-priority-${priority}`;

  const handleRejectConfirm = () => {
    const feedback = [selectedRejectReason, rejectComment.trim()]
      .filter(Boolean)
      .join(' — ');
    onReject?.(feedback || 'Non spécifié');
    setRejectOpen(false);
    setSelectedRejectReason(null);
    setRejectComment('');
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
        className={`group relative w-full text-left rounded-2xl border transition-all duration-300 overflow-hidden ${
          isTerminal
            ? 'opacity-60 bg-card border-border/60'
            : isSelected
              ? 'ring-2 ring-primary/40 shadow-lg shadow-primary/8 bg-card border-primary/20'
              : 'bg-card border-border hover:shadow-md hover:border-border/80 hover:-translate-y-0.5'
        }`}
      >
        {/* Priority accent bar */}
        {!isTerminal && (
          <div
            className="absolute top-0 left-0 w-1 h-full rounded-l-2xl"
            style={{ backgroundColor: `hsl(var(--priority-${priority}))` }}
          />
        )}

        <div className="p-4 pl-5">
          {/* Meta row */}
          <div className="flex items-center gap-1.5 mb-2.5 flex-wrap">
            <Badge variant="outline" className={`${badgeSizeCard} rounded-full ${priorityConf.pillClass}`}>
              <PriorityIcon className="w-3 h-3" />
              {priorityConf.label}
            </Badge>

            {isDelegated && action.status !== 'delegated' && (
              <Badge variant="outline" className={`${badgeSizeCard} rounded-full border-primary/30 text-primary bg-primary/5`}>
                <Users className="w-3 h-3" />
                Déléguée
              </Badge>
            )}

            {(isTerminal || isDelegated) && onUndo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto h-5 text-[11px] px-2 rounded-full"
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
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              isDone
                ? 'bg-success/10'
                : action.status === 'rejected'
                  ? 'bg-destructive/10'
                  : action.status === 'delegated'
                    ? 'bg-primary/10'
                    : 'bg-muted/80 group-hover:bg-muted'
            }`}>
              {isDone ? (
                <CheckCircle2 className="w-5 h-5 text-success" />
              ) : action.status === 'rejected' ? (
                <XCircle className="w-5 h-5 text-destructive" />
              ) : action.status === 'delegated' ? (
                <Users className="w-5 h-5 text-primary" />
              ) : (
                <CategoryIcon className="w-5 h-5 text-muted-foreground" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <h3 className={`font-semibold text-[15px] text-foreground leading-snug ${isTerminal ? 'line-through decoration-muted-foreground/40' : ''}`}>
                {action.title}
              </h3>
              <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                {action.subtitle}
              </p>

              {action.status === 'rejected' && action.tags?.find(t => t.startsWith('Rejet:')) && (
                <p className="text-[11px] text-destructive mt-1.5 flex items-center gap-1">
                  <XCircle className="w-3 h-3 shrink-0" />
                  {action.tags.find(t => t.startsWith('Rejet:'))?.replace('Rejet: ', '')}
                </p>
              )}

              {!isTerminal && (effectiveShowTime || effectiveShowImpact) && (
                <div className="flex items-center gap-3 mt-2">
                  {effectiveShowTime && action.estimated_minutes && action.estimated_minutes > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium bg-muted/60 px-2 py-0.5 rounded-full">
                      <Clock className="w-3 h-3" />
                      ~{action.estimated_minutes} min
                    </span>
                  )}
                  {effectiveShowImpact && action.revenue_impact && action.revenue_impact > 0 && (
                    <span className="inline-flex items-center text-[11px] text-success font-semibold bg-success/8 px-2 py-0.5 rounded-full">
                      +{action.revenue_impact}€ potentiel
                    </span>
                  )}
                </div>
              )}
            </div>

            {!isTerminal && (
              <ChevronRight className="w-4 h-4 text-muted-foreground/30 shrink-0 mt-1.5 group-hover:text-muted-foreground/60 transition-colors" />
            )}
          </div>

          {/* Quick actions */}
          {showQuickActions && (
            <div className="mt-3 pt-3 border-t border-border/40 flex flex-wrap gap-2">
              {typeof onReject === 'function' && (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="flex-1 text-sm rounded-xl text-destructive border-destructive/20 hover:bg-destructive/8 hover:border-destructive/40 transition-all"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRejectOpen(true);
                  }}
                >
                  <XCircle className="w-4 h-4 mr-1.5" />
                  Impossible
                </Button>
              )}
              {canDelegate && !isDelegated && typeof onDelegate === 'function' && (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="flex-1 text-sm rounded-xl hover:border-primary/40 hover:bg-primary/5 transition-all"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelegate();
                  }}
                >
                  <Users className="w-4 h-4 mr-1.5" />
                  Déléguer
                </Button>
              )}

              {typeof onComplete === 'function' && (
                <Button
                  type="button"
                  variant="success"
                  size="default"
                  className="flex-1 text-sm rounded-xl shadow-sm shadow-success/20 hover:shadow-md hover:shadow-success/30 transition-all"
                  onClick={(e) => {
                    e.stopPropagation();
                    onComplete();
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  Réalisée
                </Button>
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-destructive" />
              Marquer comme impossible
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {action.title}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Motif</Label>
              <div className="flex flex-wrap gap-2">
                {rejectReasons.map((reason) => (
                  <Badge
                    key={reason}
                    variant="outline"
                    className={`cursor-pointer transition-colors px-3 py-1.5 text-xs ${
                      selectedRejectReason === reason
                        ? 'bg-destructive/15 text-destructive border-destructive/50'
                        : 'hover:bg-muted'
                    }`}
                    onClick={() =>
                      setSelectedRejectReason(
                        selectedRejectReason === reason ? null : reason
                      )
                    }
                  >
                    {reason}
                  </Badge>
                ))}
              </div>
            </div>

            {flags.feature_reject_comment && (
              <div className="space-y-2">
                <Label htmlFor="reject-comment-card" className="flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Commentaire (optionnel)
                </Label>
                <Textarea
                  id="reject-comment-card"
                  placeholder="Précisions supplémentaires..."
                  value={rejectComment}
                  onChange={(e) => setRejectComment(e.target.value)}
                  rows={2}
                />
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => {
              setRejectOpen(false);
              setSelectedRejectReason(null);
              setRejectComment('');
            }}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejectConfirm}
            >
              Confirmer le rejet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ActionCard;

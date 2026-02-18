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
        className={`smart-card ${priorityCardClass} w-full text-left p-4 transition-all duration-300 ${isTerminal ? 'opacity-50' : ''} ${isSelected ? 'ring-2 ring-primary/50 shadow-md shadow-primary/10 bg-primary/[0.03]' : 'bg-card'}`}
      >
        {/* Meta row */}
        <div className="flex items-center gap-1.5 mb-3 flex-wrap">
          <Badge variant="outline" className={`${badgeSizeCard} ${priorityConf.pillClass}`}>
            <PriorityIcon className="w-3 h-3" />
            {priorityConf.label}
          </Badge>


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
            isDone ? 'bg-success/10' : action.status === 'rejected' ? 'bg-destructive/10' : action.status === 'delegated' ? 'bg-primary/10' : 'bg-muted'
          }`}>
            {isDone ? (
              <CheckCircle2 className="w-4.5 h-4.5 text-success" />
            ) : action.status === 'rejected' ? (
              <XCircle className="w-4.5 h-4.5 text-destructive" />
            ) : action.status === 'delegated' ? (
              <Users className="w-4.5 h-4.5 text-primary" />
            ) : (
              <CategoryIcon className="w-4.5 h-4.5 text-muted-foreground" />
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

            {!isTerminal && (effectiveShowTime || effectiveShowImpact) && (
              <div className="flex items-center gap-3 mt-1.5">
                {effectiveShowTime && action.estimated_minutes && action.estimated_minutes > 0 && (
                  <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    ~{action.estimated_minutes} min
                  </p>
                )}
                {effectiveShowImpact && action.revenue_impact && action.revenue_impact > 0 && (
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
          <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap gap-2">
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
                Impossible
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
                Réalisée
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

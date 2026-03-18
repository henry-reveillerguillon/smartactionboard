import { useState } from 'react';
import { CheckCircle2, Users, XCircle, Loader2, MessageSquare, CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ActionStatus, actionStatusConfig, rejectReasons } from '@/types/action';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';

interface ActionStatusSelectorProps {
  currentStatus: ActionStatus;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  onPostpone?: () => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
}

export function ActionStatusSelector({
  currentStatus,
  onStatusChange,
  onPostpone,
  canDelegate = false,
  isManager = false,
  loading = false,
}: ActionStatusSelectorProps) {
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedRejectReason, setSelectedRejectReason] = useState<string | null>(null);
  const [rejectComment, setRejectComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [postponeDialogOpen, setPostponeDialogOpen] = useState(false);
  const { flags } = useFeatureFlags();

  const handleStatusClick = async (status: ActionStatus) => {
    if (status === 'rejected') {
      setRejectDialogOpen(true);
      return;
    }
    
    setSubmitting(true);
    await onStatusChange(status);
    setSubmitting(false);
  };

  const handlePostpone = async () => {
    if (!onPostpone) return;
    setSubmitting(true);
    await onPostpone();
    setSubmitting(false);
    setPostponeDialogOpen(false);
  };

  const handleRejectConfirm = async () => {
    setSubmitting(true);
    const feedback = [selectedRejectReason, rejectComment.trim()]
      .filter(Boolean)
      .join(' — ');
    await onStatusChange('rejected', feedback || undefined);
    setSubmitting(false);
    setRejectDialogOpen(false);
    setSelectedRejectReason(null);
    setRejectComment('');
  };

  const isDisabled = loading || submitting;

  // Build buttons: Impossible | Postpone | Delegate | Done
  const showReject = currentStatus !== 'rejected';
  const showDelegate = canDelegate && currentStatus !== 'delegated';
  const showDone = currentStatus !== 'done';
  const showPostpone = !!onPostpone;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2">
        {showReject && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isDisabled}
            onClick={() => handleStatusClick('rejected')}
            className="flex-1 sm:flex-none gap-1.5"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
            {actionStatusConfig.rejected.label}
          </Button>
        )}

        {showPostpone && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isDisabled}
            onClick={() => setPostponeDialogOpen(true)}
            className="flex-1 sm:flex-none gap-1.5"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4" />}
            Demain
          </Button>
        )}

        {showDelegate && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isDisabled}
            onClick={() => handleStatusClick('delegated')}
            className="flex-1 sm:flex-none gap-1.5"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
            {actionStatusConfig.delegated.label}
          </Button>
        )}

        {showDone && (
          <Button
            type="button"
            variant="success"
            size="sm"
            disabled={isDisabled}
            onClick={() => handleStatusClick('done')}
            className="flex-1 sm:flex-none gap-1.5"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {actionStatusConfig.done.label}
          </Button>
        )}
      </div>

      {/* Reject reason dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marquer comme impossible</DialogTitle>
            <DialogDescription>
              Sélectionnez un motif pour enrichir les futures recommandations.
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
                <Label htmlFor="reject-comment" className="flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Commentaire (optionnel)
                </Label>
                <Textarea
                  id="reject-comment"
                  placeholder="Précisions supplémentaires..."
                  value={rejectComment}
                  onChange={(e) => setRejectComment(e.target.value)}
                  rows={2}
                />
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setSelectedRejectReason(null);
                setRejectComment('');
              }}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRejectConfirm}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <XCircle className="w-4 h-4 mr-2" />
              )}
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Postpone confirmation */}
      <AlertDialog open={postponeDialogOpen} onOpenChange={setPostponeDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reporter à demain ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action sera déplacée à demain et disparaîtra de votre liste du jour.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handlePostpone} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <CalendarClock className="w-4 h-4 mr-1" />
              Reporter
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

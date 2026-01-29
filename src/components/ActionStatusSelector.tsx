import { useState } from 'react';
import { CheckCircle2, Clock, Users, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ActionStatus, actionStatusConfig } from '@/types/action';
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

interface ActionStatusSelectorProps {
  currentStatus: ActionStatus;
  onStatusChange: (status: ActionStatus, rejectReason?: string) => Promise<void>;
  canDelegate?: boolean;
  isManager?: boolean;
  loading?: boolean;
}

const statusOptions: Array<{
  status: ActionStatus;
  icon: typeof CheckCircle2;
  variant: 'default' | 'outline' | 'success' | 'destructive';
}> = [
  { status: 'in_progress', icon: Clock, variant: 'outline' },
  { status: 'done', icon: CheckCircle2, variant: 'success' },
  { status: 'delegated', icon: Users, variant: 'outline' },
  { status: 'rejected', icon: XCircle, variant: 'destructive' },
];

export function ActionStatusSelector({
  currentStatus,
  onStatusChange,
  canDelegate = false,
  isManager = false,
  loading = false,
}: ActionStatusSelectorProps) {
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleStatusClick = async (status: ActionStatus) => {
    if (status === 'rejected') {
      setRejectDialogOpen(true);
      return;
    }
    
    setSubmitting(true);
    await onStatusChange(status);
    setSubmitting(false);
  };

  const handleRejectConfirm = async () => {
    setSubmitting(true);
    await onStatusChange('rejected', rejectReason.trim() || undefined);
    setSubmitting(false);
    setRejectDialogOpen(false);
    setRejectReason('');
  };

  // Filter options based on permissions
  const availableOptions = statusOptions.filter((opt) => {
    // Delegate only available for managers
    if (opt.status === 'delegated' && !canDelegate) return false;
    // Hide current status
    if (opt.status === currentStatus) return false;
    // If already delegated, don't show delegate again
    if (opt.status === 'delegated' && currentStatus === 'delegated') return false;
    return true;
  });

  const isDisabled = loading || submitting;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2">
        {availableOptions.map(({ status, icon: Icon, variant }) => {
          const config = actionStatusConfig[status];
          return (
            <Button
              key={status}
              type="button"
              variant={variant}
              size="sm"
              disabled={isDisabled}
              onClick={() => handleStatusClick(status)}
              className="flex-1 sm:flex-none gap-1.5"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Icon className="w-4 h-4" />
              )}
              {config.label}
            </Button>
          );
        })}
      </div>

      {/* Reject reason dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeter cette action</DialogTitle>
            <DialogDescription>
              Indiquez la raison du rejet. Cette information sera utilisée pour améliorer les futures recommandations.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-3 py-2">
            <Label htmlFor="reject-reason">Raison du rejet (optionnel)</Label>
            <Textarea
              id="reject-reason"
              placeholder="Ex: Non pertinent pour ce magasin, Déjà traité, Hors saison..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setRejectReason('');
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
              Confirmer le rejet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

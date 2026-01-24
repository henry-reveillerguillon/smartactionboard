import { ArrowLeft, AlertTriangle, User, TrendingUp, Lightbulb } from 'lucide-react';
import { Action, ActionCategory } from '@/types/action';
import { Button } from '@/components/ui/button';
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
  onComplete: () => void;
  onDelegate?: () => void;
  canDelegate?: boolean;
}

const categoryIcons: Record<ActionCategory, typeof AlertTriangle> = {
  STOCK: AlertTriangle,
  CLIENT: User,
  MERCH: TrendingUp,
};

const categoryLabels: Record<ActionCategory, string> = {
  STOCK: 'Alerte stock',
  CLIENT: 'Priorité client',
  MERCH: 'Merchandising',
};

const ActionDetail = ({ action, open, onBack, onComplete, onDelegate, canDelegate = true }: ActionDetailProps) => {
  const CategoryIcon = categoryIcons[action.category];

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onBack()}>
      <SheetContent side="bottom" className="h-[85vh] flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border text-left">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <CategoryIcon className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-muted-foreground mb-1">
                {categoryLabels[action.category]}
              </div>
              <SheetTitle className="text-lg font-bold truncate">{action.title}</SheetTitle>
            </div>
          </div>
          <SheetDescription className="text-sm">{action.subtitle}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-auto px-6 py-4 space-y-4">
          {/* Context Section */}
          <section className="bg-card rounded-2xl p-5 border border-border">
            <h3 className="font-semibold text-foreground mb-2">Pourquoi ?</h3>
            <p className="text-muted-foreground leading-relaxed">
              {action.reason}
            </p>
          </section>

          {/* Instruction Section */}
          <section className="bg-primary/5 rounded-2xl p-5 border border-primary/20">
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
        </div>

        <footer className="p-6 bg-card border-t border-border">
          <div className="flex gap-3">
            {canDelegate ? (
              <Button
                variant="secondary"
                onClick={onDelegate}
                className="flex-1"
              >
                Déléguer
              </Button>
            ) : null}
            <Button
              variant="success"
              onClick={onComplete}
              className="flex-1"
            >
              Marquer comme fait
            </Button>
          </div>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default ActionDetail;

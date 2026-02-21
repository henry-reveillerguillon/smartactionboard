import { useState } from 'react';
import { MessageSquarePlus, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';

export function FeedbackDialog() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const { user } = useAuth();

  const handleSubmit = async () => {
    if (!user || !message.trim()) return;
    setSending(true);
    const { error } = await supabase.from('app_feedback').insert({
      user_id: user.id,
      rating: rating || null,
      message: message.trim(),
    });
    setSending(false);
    if (error) {
      toast({ title: 'Erreur', description: "Le feedback n'a pas pu être envoyé." });
    } else {
      toast({ title: 'Merci !', description: 'Votre feedback a bien été envoyé.' });
      setOpen(false);
      setRating(0);
      setMessage('');
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start gap-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-primary/8 px-3 py-2.5 h-auto text-sm"
        onClick={() => setOpen(true)}
      >
        <MessageSquarePlus className="h-[18px] w-[18px] shrink-0" />
        Donner mon avis
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-primary" />
              Votre avis compte
            </DialogTitle>
            <DialogDescription>
              Aidez-nous à améliorer l'application avec vos retours.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Note (optionnel)</Label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className="p-0.5 transition-transform hover:scale-110"
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setRating(rating === star ? 0 : star)}
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        star <= (hovered || rating)
                          ? 'fill-warning text-warning'
                          : 'text-muted-foreground/30'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="feedback-message">Message *</Label>
              <Textarea
                id="feedback-message"
                placeholder="Suggestions, problèmes rencontrés, fonctionnalités souhaitées..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button onClick={handleSubmit} disabled={!message.trim() || sending}>
              {sending ? 'Envoi…' : 'Envoyer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

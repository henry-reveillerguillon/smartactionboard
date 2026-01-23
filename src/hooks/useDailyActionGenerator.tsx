import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export function useDailyActionGenerator({ onGenerated }: { onGenerated: () => Promise<void> | void }) {
  const [loading, setLoading] = useState(false);

  const generate = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-daily-actions');
      if (error) throw error;
      await onGenerated();
      toast({ title: 'New Daily 3 generated', description: 'Today’s actions were refreshed based on your recent performance.' });
      return data;
    } catch (e: any) {
      console.error('generate daily actions failed', e);
      const status = e?.context?.status;
      if (status === 429) {
        toast({ title: 'AI rate limit', description: 'Please wait a moment and try again.' });
      } else if (status === 402) {
        toast({ title: 'AI credits needed', description: 'Please add credits to continue using AI generation.' });
      } else {
        toast({ title: 'Generation failed', description: 'Please try again.' });
      }
    } finally {
      setLoading(false);
    }
  }, [onGenerated]);

  return { generate, loading };
}

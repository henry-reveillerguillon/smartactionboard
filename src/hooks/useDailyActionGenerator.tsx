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
      toast({ title: 'Nouvelles actions générées', description: 'Vos 3 actions du jour ont été mises à jour selon vos derniers résultats.' });
      return data;
    } catch (e: any) {
      console.error('generate daily actions failed', e);
      const status = e?.context?.status;
      if (status === 429) {
        toast({ title: 'Limite atteinte', description: 'Veuillez patienter un instant puis réessayer.' });
      } else if (status === 402) {
        toast({ title: 'Crédits requis', description: 'Ajoutez des crédits pour continuer à utiliser la génération.' });
      } else {
        toast({ title: 'Échec de génération', description: 'Veuillez réessayer.' });
      }
    } finally {
      setLoading(false);
    }
  }, [onGenerated]);

  return { generate, loading };
}

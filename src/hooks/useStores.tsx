import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type StoreRow = {
  id: string;
  label: string;
  city_id: string;
};

export function useStores() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('stores').select('id,label,city_id').order('label', { ascending: true });
      if (error) throw error;
      setStores((data ?? []) as StoreRow[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const byId = useMemo(() => {
    const m = new Map<string, StoreRow>();
    for (const s of stores) m.set(s.id, s);
    return m;
  }, [stores]);

  const getStore = useCallback((id: string) => byId.get(id) ?? null, [byId]);

  const updateStoreCity = useCallback(async (storeId: string, cityId: string) => {
    // RLS restricts updates to managers.
    const { error } = await supabase.from('stores').update({ city_id: cityId }).eq('id', storeId);
    if (error) throw error;
    await refresh();
  }, [refresh]);

  return { stores, loading, refresh, getStore, updateStoreCity };
}

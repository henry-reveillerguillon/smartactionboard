import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { z } from 'zod';

export type StoreRow = {
  id: string;
  label: string;
  city_id: string;
  brief_time: string;
};

const storeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9][a-z0-9_-]*$/i, 'Format attendu : lettres/chiffres, tiret ou underscore');

const storeLabelSchema = z.string().trim().min(1).max(80);
const cityIdSchema = z.string().trim().min(1).max(40);

export function useStores() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('stores').select('id,label,city_id,brief_time').order('label', { ascending: true });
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

  const updateStore = useCallback(
    async (storeId: string, patch: { label?: string; city_id?: string; brief_time?: string }) => {
      const next: { label?: string; city_id?: string; brief_time?: string } = {};
      if (patch.label !== undefined) {
        const parsed = storeLabelSchema.safeParse(patch.label);
        if (!parsed.success) throw new Error('Label invalide');
        next.label = parsed.data;
      }
      if (patch.city_id !== undefined) {
        const parsed = cityIdSchema.safeParse(patch.city_id);
        if (!parsed.success) throw new Error('Ville invalide');
        next.city_id = parsed.data;
      }
      if (patch.brief_time !== undefined) {
        if (!/^\d{2}:\d{2}$/.test(patch.brief_time)) throw new Error('Heure invalide');
        next.brief_time = patch.brief_time;
      }
      if (Object.keys(next).length === 0) return;

      const { error } = await supabase.from('stores').update(next).eq('id', storeId);
      if (error) throw error;
      await refresh();
    },
    [refresh],
  );

  const updateStoreLabel = useCallback(async (storeId: string, label: string) => {
    const nextLabelParsed = storeLabelSchema.safeParse(label);
    if (!nextLabelParsed.success) throw new Error('Label invalide');
    const { error } = await supabase.from('stores').update({ label: nextLabelParsed.data }).eq('id', storeId);
    if (error) throw error;
    await refresh();
  }, [refresh]);

  const createStore = useCallback(async (store: { id: string; label: string; city_id: string }) => {
    const next = {
      id: storeIdSchema.parse(store.id),
      label: storeLabelSchema.parse(store.label),
      city_id: cityIdSchema.parse(store.city_id),
    };
    const { error } = await supabase.from('stores').insert(next);
    if (error) throw error;
    await refresh();
  }, [refresh]);

  return { stores, loading, refresh, getStore, updateStoreCity, updateStoreLabel, updateStore, createStore };
}

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/lib/briefTone';

type DbRole = 'manager' | 'equipe';

function normalizeRole(role: string | null | undefined): UserRole {
  return role === 'equipe' ? 'equipe' : 'manager';
}

export function useUserRole() {
  const { user } = useAuth();
  // Default to the least-privileged role until the backend confirms.
  const [role, setRoleState] = useState<UserRole>('equipe');
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        // Create a default (least-privileged) role row if missing.
        const { error: insertError } = await supabase
          .from('user_roles')
          .insert({ user_id: user.id, role: 'equipe' satisfies DbRole });
        if (insertError) throw insertError;
        setRoleState('equipe');
        window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: 'equipe' as UserRole } }));
        return;
      }

      const next = normalizeRole(data.role);
      setRoleState(next);
      window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: next } }));
    } catch {
      // keep last known role
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setRole = useCallback(
    async (next: UserRole) => {
      if (!user) return;
      const normalized: DbRole = next === 'equipe' ? 'equipe' : 'manager';

      // Users cannot self-promote to manager (backend blocks this). Keep UX aligned.
      if (normalized === 'manager') {
        await refresh();
        return;
      }

      // optimistic
      setRoleState(next);
      window.dispatchEvent(new CustomEvent('np:role-changed', { detail: { role: next } }));

      const { error } = await supabase
        .from('user_roles')
        .upsert({ user_id: user.id, role: normalized }, { onConflict: 'user_id' });

      if (error) {
        // revert by refetch
        await refresh();
      }
    },
    [refresh, user],
  );

  return { role, setRole, loading, refresh };
}
